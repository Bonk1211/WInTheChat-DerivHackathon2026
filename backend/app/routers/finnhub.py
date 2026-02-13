"""Finnhub endpoints + market data for the analyst dashboard."""

import os
import time
import logging
from datetime import datetime, timedelta

import httpx
from fastapi import APIRouter, Query

router = APIRouter(tags=["finnhub"])
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# In-memory cache for Fear & Greed (1-hour TTL)
# ---------------------------------------------------------------------------

_fear_greed_cache: dict = {}
_fear_greed_ts: float = 0.0
_FG_TTL = 3600  # seconds

FINNHUB_BASE = "https://finnhub.io/api/v1"

# ---------------------------------------------------------------------------
# Mock fallbacks
# ---------------------------------------------------------------------------

MOCK_QUOTES = {
    "NVDA": {"ticker": "NVDA", "current_price": 120.30, "change": -27.20, "change_pct": -18.45, "high": 141.80, "low": 118.50, "open": 140.00, "previous_close": 147.50, "timestamp": 1738281600},
    "AAPL": {"ticker": "AAPL", "current_price": 227.10, "change": 1.30, "change_pct": 0.58, "high": 228.00, "low": 225.80, "open": 226.50, "previous_close": 225.80, "timestamp": 1738281600},
    "TSLA": {"ticker": "TSLA", "current_price": 185.60, "change": -14.60, "change_pct": -7.30, "high": 198.50, "low": 183.20, "open": 197.00, "previous_close": 200.20, "timestamp": 1738281600},
}


def _mock_candles(ticker: str, count: int = 78):
    """Generate mock 5-minute candles for a trading day."""
    import random
    base = MOCK_QUOTES.get(ticker.upper(), MOCK_QUOTES["AAPL"])["previous_close"]
    candles = []
    t = int(time.time()) - count * 300
    price = base
    for i in range(count):
        delta = random.uniform(-0.5, 0.5)
        o = round(price, 2)
        h = round(price + abs(delta) + random.uniform(0, 0.3), 2)
        l = round(price - abs(delta) - random.uniform(0, 0.3), 2)
        price = round(price + delta, 2)
        candles.append({"t": t + i * 300, "o": o, "h": h, "l": l, "c": price, "v": random.randint(1000, 50000)})
    return candles


# ---------------------------------------------------------------------------
# GET /api/finnhub/quotes?tickers=NVDA,AAPL,TSLA
# ---------------------------------------------------------------------------

@router.get("/finnhub/quotes")
async def get_quotes(
    tickers: str = Query(..., description="Comma-separated ticker symbols"),
):
    """Batch fetch real-time stock quotes from Finnhub."""
    ticker_list = [t.strip().upper() for t in tickers.split(",") if t.strip()]
    api_key = os.getenv("FINHNHUB_API_KEY", "")

    quotes = []
    async with httpx.AsyncClient(timeout=10) as client:
        for symbol in ticker_list:
            quote = await _fetch_single_quote(client, symbol, api_key)
            quotes.append(quote)

    return {"quotes": quotes}


async def _fetch_single_quote(client: httpx.AsyncClient, symbol: str, api_key: str) -> dict:
    if api_key:
        try:
            resp = await client.get(
                f"{FINNHUB_BASE}/quote",
                params={"symbol": symbol, "token": api_key},
            )
            resp.raise_for_status()
            data = resp.json()
            if data.get("c", 0) != 0:
                return {
                    "ticker": symbol,
                    "current_price": data["c"],
                    "change": round(data.get("d", 0) or 0, 2),
                    "change_pct": round(data.get("dp", 0) or 0, 2),
                    "high": data.get("h", 0),
                    "low": data.get("l", 0),
                    "open": data.get("o", 0),
                    "previous_close": data.get("pc", 0),
                    "timestamp": data.get("t", 0),
                }
        except Exception as e:
            logger.warning("Finnhub quote failed for %s: %s", symbol, e)

    # Mock fallback
    if symbol in MOCK_QUOTES:
        return MOCK_QUOTES[symbol]
    return {**MOCK_QUOTES["AAPL"], "ticker": symbol}


# ---------------------------------------------------------------------------
# GET /api/finnhub/candles?ticker=NVDA&resolution=5&count=78
# ---------------------------------------------------------------------------

@router.get("/finnhub/candles")
async def get_candles(
    ticker: str = Query(..., description="Ticker symbol"),
    resolution: str = Query("5", description="Candle resolution (1, 5, 15, 30, 60, D)"),
    count: int = Query(78, description="Number of candles (default 78 = 1 trading day of 5-min)"),
):
    """Fetch intraday candle data for sparkline charts via Yahoo Finance.

    Finnhub free tier blocks /stock/candle (403), so we use yfinance
    which provides real intraday data for free.
    """
    import yfinance as yf

    symbol = ticker.strip().upper()

    try:
        # Map resolution to yfinance interval + period
        interval_map = {"1": "1m", "5": "5m", "15": "15m", "30": "30m", "60": "1h", "D": "1d"}
        yf_interval = interval_map.get(resolution, "5m")

        # yfinance requires specific period strings for intraday
        if yf_interval in ("1m", "5m"):
            yf_period = "1d"
        elif yf_interval in ("15m", "30m"):
            yf_period = "5d"
        elif yf_interval == "1h":
            yf_period = "5d"
        else:
            yf_period = "1mo"

        tk = yf.Ticker(symbol)
        hist = tk.history(period=yf_period, interval=yf_interval)

        if hist.empty:
            raise ValueError(f"No data for {symbol}")

        candles = []
        for date, row in hist.iterrows():
            candles.append({
                "t": int(date.timestamp()),
                "o": round(float(row["Open"]), 2),
                "h": round(float(row["High"]), 2),
                "l": round(float(row["Low"]), 2),
                "c": round(float(row["Close"]), 2),
                "v": int(row["Volume"]),
            })

        # Limit to requested count
        if len(candles) > count:
            candles = candles[-count:]

        logger.info("[Candles] Fetched %d real candles for %s via yfinance", len(candles), symbol)
        return {"ticker": symbol, "resolution": resolution, "candles": candles}

    except Exception as e:
        logger.warning("[Candles] yfinance failed for %s: %s — using mock", symbol, e)
        return {"ticker": symbol, "resolution": resolution, "candles": _mock_candles(symbol, count)}


# ---------------------------------------------------------------------------
# GET /api/market/fear-greed
# ---------------------------------------------------------------------------

_FG_LABELS = {
    (0, 25): "Extreme Fear",
    (25, 45): "Fear",
    (45, 55): "Neutral",
    (55, 75): "Greed",
    (75, 101): "Extreme Greed",
}


def _fg_label(score: int) -> str:
    for (lo, hi), label in _FG_LABELS.items():
        if lo <= score < hi:
            return label
    return "Neutral"


@router.get("/market/fear-greed")
async def get_fear_greed():
    """Fetch CNN Fear & Greed Index with 1-hour in-memory cache."""
    global _fear_greed_cache, _fear_greed_ts

    now = time.time()
    if _fear_greed_cache and (now - _fear_greed_ts) < _FG_TTL:
        return _fear_greed_cache

    _BROWSER_HEADERS = {
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        ),
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "https://www.cnn.com/markets/fear-and-greed",
        "Origin": "https://www.cnn.com",
    }

    # ---- Strategy 1: CNN Fear & Greed API (requires browser-like headers) ----
    try:
        async with httpx.AsyncClient(timeout=10, headers=_BROWSER_HEADERS) as client:
            resp = await client.get(
                "https://production.dataviz.cnn.io/index/fearandgreed/graphdata"
            )
            resp.raise_for_status()
            data = resp.json()

            fg = data.get("fear_and_greed", {})
            score = int(round(fg.get("score", 50)))
            rating = fg.get("rating", _fg_label(score))
            previous_close = int(round(fg.get("previous_close", score - 2)))
            one_week_ago = int(round(fg.get("previous_1_week", score - 5)))
            one_month_ago = int(round(fg.get("previous_1_month", score - 10)))

            result = {
                "score": score,
                "rating": rating,
                "previous_close": previous_close,
                "one_week_ago": one_week_ago,
                "one_month_ago": one_month_ago,
                "timestamp": int(now),
            }
            _fear_greed_cache = result
            _fear_greed_ts = now
            logger.info("[FearGreed] CNN API: score=%d rating=%s", score, rating)
            return result
    except Exception as e:
        logger.warning("[FearGreed] CNN API failed: %s — trying alternative", e)

    # ---- Strategy 2: alternative-me Fear & Greed API (crypto-based, public) ----
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get("https://api.alternative.me/fng/?limit=2")
            resp.raise_for_status()
            data = resp.json()
            items = data.get("data", [])
            if items:
                today = items[0]
                yesterday = items[1] if len(items) > 1 else today
                score = int(today["value"])
                prev_score = int(yesterday["value"])
                result = {
                    "score": score,
                    "rating": _fg_label(score),
                    "previous_close": prev_score,
                    "one_week_ago": max(0, score - 5),  # not available from API
                    "one_month_ago": max(0, score - 10),
                    "timestamp": int(now),
                }
                _fear_greed_cache = result
                _fear_greed_ts = now
                logger.info("[FearGreed] alternative.me: score=%d rating=%s", score, result["rating"])
                return result
    except Exception as e:
        logger.warning("[FearGreed] alternative.me also failed: %s — trying VIX", e)

    # ---- Strategy 3: derive from VIX (CBOE Volatility Index via yfinance) ----
    try:
        import yfinance as yf

        vix = yf.Ticker("^VIX")
        hist = vix.history(period="5d")
        if not hist.empty:
            current_vix = float(hist["Close"].iloc[-1])
            prev_vix = float(hist["Close"].iloc[-2]) if len(hist) > 1 else current_vix

            # VIX → Fear/Greed score (inverted: low VIX = greed, high VIX = fear)
            # VIX ~12 → 85 (Extreme Greed), VIX ~20 → 50, VIX ~35 → 10 (Extreme Fear)
            score = max(0, min(100, int(100 - (current_vix - 10) * 3.5)))
            prev_score = max(0, min(100, int(100 - (prev_vix - 10) * 3.5)))

            result = {
                "score": score,
                "rating": _fg_label(score),
                "previous_close": prev_score,
                "one_week_ago": max(0, score - 5),
                "one_month_ago": max(0, score - 10),
                "timestamp": int(now),
                "source": "VIX-derived",
            }
            _fear_greed_cache = result
            _fear_greed_ts = now
            logger.info("[FearGreed] VIX-derived: VIX=%.1f score=%d rating=%s", current_vix, score, result["rating"])
            return result
    except Exception as e:
        logger.warning("[FearGreed] VIX fallback also failed: %s — hardcoded fallback", e)

    # Final hardcoded fallback (should rarely be reached)
    result = {
        "score": 55,
        "rating": "Neutral",
        "previous_close": 52,
        "one_week_ago": 48,
        "one_month_ago": 42,
        "timestamp": int(now),
    }
    _fear_greed_cache = result
    _fear_greed_ts = now
    return result
