"""Long-term investor analysis — fundamentals, valuation bands, dividends, capital allocation, peer comparison."""

import logging
import math
import time
from typing import Any

import yfinance as yf
from fastapi import APIRouter, Query

router = APIRouter(tags=["investor"])
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _safe_float(val: Any, default: float = 0.0) -> float:
    """Convert any value to float safely."""
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return default
    try:
        return round(float(val), 2)
    except (ValueError, TypeError):
        return default


def _annual_financials(ticker_obj: yf.Ticker) -> list[dict]:
    """Extract multi-year Revenue, Net Income, FCF from yfinance."""
    rows: list[dict] = []

    # Income statement
    inc = ticker_obj.financials  # columns = dates, rows = line items
    cf = ticker_obj.cashflow

    if inc is None or inc.empty:
        return rows

    dates = list(inc.columns)
    dates.sort()

    for dt in dates:
        year = dt.year if hasattr(dt, "year") else int(str(dt)[:4])
        revenue = _safe_float(inc.at["Total Revenue", dt]) if "Total Revenue" in inc.index else 0
        net_income = _safe_float(inc.at["Net Income", dt]) if "Net Income" in inc.index else 0

        # FCF = Operating Cash Flow - Capital Expenditures
        op_cf = 0.0
        capex = 0.0
        if cf is not None and not cf.empty and dt in cf.columns:
            op_cf_keys = ["Operating Cash Flow", "Total Cash From Operating Activities"]
            for k in op_cf_keys:
                if k in cf.index:
                    op_cf = _safe_float(cf.at[k, dt])
                    break
            capex_keys = ["Capital Expenditure", "Capital Expenditures"]
            for k in capex_keys:
                if k in cf.index:
                    capex = _safe_float(cf.at[k, dt])
                    break
        fcf = round(op_cf + capex, 2)  # capex is negative

        rows.append({
            "year": year,
            "revenue": revenue,
            "net_income": net_income,
            "operating_cashflow": op_cf,
            "capex": capex,
            "fcf": fcf,
        })

    # Sort by year ascending
    rows.sort(key=lambda r: r["year"])
    return rows


def _valuation_bands(ticker_obj: yf.Ticker, symbol: str) -> dict:
    """Compute historical P/E band data for price chart overlay."""
    try:
        hist = ticker_obj.history(period="5y", interval="1mo")
        if hist.empty:
            return {"prices": [], "bands": {}}

        info = ticker_obj.info or {}
        trailing_eps = _safe_float(info.get("trailingEps", 0))

        prices = []
        for dt, row in hist.iterrows():
            prices.append({
                "date": dt.strftime("%Y-%m"),
                "price": round(float(row["Close"]), 2),
            })

        # Compute implied price at different P/E multiples
        # Get historical P/E data by dividing price by EPS
        pe_ratios = []
        if trailing_eps > 0:
            for p in prices:
                pe = p["price"] / trailing_eps
                pe_ratios.append(pe)

        if pe_ratios:
            avg_pe = sum(pe_ratios) / len(pe_ratios)
            std_pe = (sum((x - avg_pe) ** 2 for x in pe_ratios) / len(pe_ratios)) ** 0.5

            # Compute band prices for each date
            for i, p in enumerate(prices):
                if trailing_eps > 0:
                    p["pe_avg"] = round(avg_pe * trailing_eps, 2)
                    p["pe_plus_1sd"] = round((avg_pe + std_pe) * trailing_eps, 2)
                    p["pe_minus_1sd"] = round((avg_pe - std_pe) * trailing_eps, 2)
                    p["pe_plus_2sd"] = round((avg_pe + 2 * std_pe) * trailing_eps, 2)
                    p["pe_minus_2sd"] = round(max(0, (avg_pe - 2 * std_pe) * trailing_eps), 2)

            return {
                "prices": prices,
                "stats": {
                    "avg_pe": round(avg_pe, 2),
                    "std_pe": round(std_pe, 2),
                    "trailing_eps": trailing_eps,
                    "current_pe": round(pe_ratios[-1], 2) if pe_ratios else None,
                },
            }

        return {"prices": prices, "stats": {}}
    except Exception as e:
        logger.warning("Valuation bands failed: %s", e)
        return {"prices": [], "stats": {}}


def _dividend_data(ticker_obj: yf.Ticker) -> dict:
    """Extract dividend history and payout ratio."""
    info = ticker_obj.info or {}

    dividend_yield = _safe_float(info.get("dividendYield", 0)) * 100
    payout_ratio = _safe_float(info.get("payoutRatio", 0)) * 100
    dividend_rate = _safe_float(info.get("dividendRate", 0))
    trailing_eps = _safe_float(info.get("trailingEps", 0))
    fcf_per_share = _safe_float(info.get("freeCashflow", 0))
    shares = _safe_float(info.get("sharesOutstanding", 1))

    # Historical dividends
    divs = ticker_obj.dividends
    annual_divs: list[dict] = []
    if divs is not None and len(divs) > 0:
        yearly: dict[int, float] = {}
        for dt, val in divs.items():
            yr = dt.year
            yearly[yr] = yearly.get(yr, 0) + float(val)
        for yr in sorted(yearly.keys()):
            annual_divs.append({"year": yr, "dps": round(yearly[yr], 4)})

    # FCF payout ratio
    fcf_payout = 0.0
    if shares > 0 and fcf_per_share > 0:
        fcf_ps = fcf_per_share / shares
        if fcf_ps > 0 and dividend_rate > 0:
            fcf_payout = round(dividend_rate / fcf_ps * 100, 2)

    return {
        "dividend_yield": round(dividend_yield, 2),
        "payout_ratio": round(payout_ratio, 2),
        "dividend_rate": dividend_rate,
        "trailing_eps": trailing_eps,
        "fcf_payout_ratio": fcf_payout,
        "annual_dividends": annual_divs,
    }


def _capital_allocation(ticker_obj: yf.Ticker) -> list[dict]:
    """Break down capital allocation from cash flow statements."""
    cf = ticker_obj.cashflow
    if cf is None or cf.empty:
        return []

    dates = sorted(cf.columns)
    rows: list[dict] = []

    for dt in dates:
        year = dt.year if hasattr(dt, "year") else int(str(dt)[:4])
        col = cf[dt]

        def _get(keys: list[str]) -> float:
            for k in keys:
                if k in col.index:
                    return _safe_float(col[k])
            return 0.0

        capex = abs(_get(["Capital Expenditure", "Capital Expenditures"]))
        dividends = abs(_get(["Common Stock Dividend Paid", "Cash Dividends Paid", "Dividends Paid"]))
        buybacks = abs(_get(["Repurchase Of Capital Stock", "Common Stock Repurchased", "Share Buyback"]))
        debt_repay = abs(_get(["Repayment Of Debt", "Long Term Debt Payments"]))
        rd = 0.0  # R&D is in income statement, not cash flow

        # Get R&D from income statement
        inc = ticker_obj.financials
        if inc is not None and not inc.empty and dt in inc.columns:
            rd_keys = ["Research Development", "Research And Development"]
            for k in rd_keys:
                if k in inc.index:
                    rd = abs(_safe_float(inc.at[k, dt]))
                    break

        rows.append({
            "year": year,
            "capex": round(capex, 2),
            "dividends": round(dividends, 2),
            "buybacks": round(buybacks, 2),
            "debt_repayment": round(debt_repay, 2),
            "r_and_d": round(rd, 2),
        })

    rows.sort(key=lambda r: r["year"])
    return rows


def _peer_comparison(symbols: list[str]) -> list[dict]:
    """Fetch ROE vs P/E for a set of peer symbols."""
    peers: list[dict] = []
    for sym in symbols:
        try:
            tk = yf.Ticker(sym)
            info = tk.info or {}
            roe = _safe_float(info.get("returnOnEquity", 0)) * 100
            pe = _safe_float(info.get("trailingPE", 0))
            market_cap = _safe_float(info.get("marketCap", 0))
            name = info.get("shortName", sym)

            if pe > 0:  # Only include stocks with valid P/E
                peers.append({
                    "symbol": sym,
                    "name": name,
                    "roe": round(roe, 2),
                    "pe": round(pe, 2),
                    "market_cap": market_cap,
                })
        except Exception as e:
            logger.debug("Peer fetch failed for %s: %s", sym, e)
    return peers


def _key_ratios(ticker_obj: yf.Ticker) -> dict:
    """Extract key fundamental ratios."""
    info = ticker_obj.info or {}
    return {
        "pe_ratio": _safe_float(info.get("trailingPE", 0)),
        "forward_pe": _safe_float(info.get("forwardPE", 0)),
        "ps_ratio": _safe_float(info.get("priceToSalesTrailing12Months", 0)),
        "pb_ratio": _safe_float(info.get("priceToBook", 0)),
        "roe": round(_safe_float(info.get("returnOnEquity", 0)) * 100, 2),
        "roa": round(_safe_float(info.get("returnOnAssets", 0)) * 100, 2),
        "debt_to_equity": _safe_float(info.get("debtToEquity", 0)),
        "current_ratio": _safe_float(info.get("currentRatio", 0)),
        "gross_margin": round(_safe_float(info.get("grossMargins", 0)) * 100, 2),
        "operating_margin": round(_safe_float(info.get("operatingMargins", 0)) * 100, 2),
        "profit_margin": round(_safe_float(info.get("profitMargins", 0)) * 100, 2),
        "revenue_growth": round(_safe_float(info.get("revenueGrowth", 0)) * 100, 2),
        "earnings_growth": round(_safe_float(info.get("earningsGrowth", 0)) * 100, 2),
        "market_cap": _safe_float(info.get("marketCap", 0)),
        "enterprise_value": _safe_float(info.get("enterpriseValue", 0)),
        "beta": _safe_float(info.get("beta", 0)),
        "fifty_two_week_high": _safe_float(info.get("fiftyTwoWeekHigh", 0)),
        "fifty_two_week_low": _safe_float(info.get("fiftyTwoWeekLow", 0)),
        "sector": info.get("sector", ""),
        "industry": info.get("industry", ""),
        "name": info.get("shortName", ""),
    }


# ---------------------------------------------------------------------------
# Default peers by sector
# ---------------------------------------------------------------------------

SECTOR_PEERS: dict[str, list[str]] = {
    "Technology": ["AAPL", "MSFT", "GOOGL", "META", "NVDA", "AMD", "CRM", "ORCL"],
    "Consumer Cyclical": ["AMZN", "TSLA", "HD", "NKE", "SBUX", "MCD"],
    "Healthcare": ["JNJ", "UNH", "PFE", "ABBV", "MRK", "LLY"],
    "Financial Services": ["JPM", "BAC", "GS", "MS", "V", "MA"],
    "Communication Services": ["GOOGL", "META", "DIS", "NFLX", "T", "VZ"],
    "Energy": ["XOM", "CVX", "COP", "SLB", "EOG", "MPC"],
    "Industrials": ["CAT", "BA", "GE", "HON", "UPS", "RTX"],
    "Consumer Defensive": ["PG", "KO", "PEP", "WMT", "COST", "CL"],
}


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------

@router.get("/investor/analysis")
async def investor_analysis(
    ticker: str = Query(..., description="Stock ticker symbol"),
    peers: str = Query("", description="Comma-separated peer symbols (optional)"),
) -> dict[str, Any]:
    """Full long-term investor analysis: fundamentals, valuation, dividends, capital, peers."""
    symbol = ticker.strip().upper()
    tk = yf.Ticker(symbol)

    # Key ratios
    ratios = _key_ratios(tk)

    # Determine peers
    peer_list: list[str] = []
    if peers:
        peer_list = [p.strip().upper() for p in peers.split(",") if p.strip()]
    else:
        # Auto-select peers from sector
        sector = ratios.get("sector", "")
        sector_stocks = SECTOR_PEERS.get(sector, [])
        peer_list = [s for s in sector_stocks if s != symbol][:6]
        if symbol not in peer_list:
            peer_list = peer_list[:5]
    # Always include the target symbol in peer comparison
    if symbol not in peer_list:
        peer_list.insert(0, symbol)

    # Run all analyses
    financials = _annual_financials(tk)
    valuation = _valuation_bands(tk, symbol)
    dividends = _dividend_data(tk)
    capital = _capital_allocation(tk)
    peer_data = _peer_comparison(peer_list)

    return {
        "ticker": symbol,
        "ratios": ratios,
        "financials": financials,
        "valuation": valuation,
        "dividends": dividends,
        "capital_allocation": capital,
        "peers": peer_data,
        "timestamp": int(time.time()),
    }
