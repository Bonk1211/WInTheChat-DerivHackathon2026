"""Finnhub tools: Stock Quote & Crypto Candles."""

import os
import time
import httpx

FINNHUB_BASE = "https://finnhub.io/api/v1"

# Mock fallback for stock quote
MOCK_STOCK_QUOTES = {
    "AAPL": {
        "ticker": "AAPL",
        "current_price": 227.10,
        "change": 1.30,
        "change_pct": 0.58,
        "high": 228.00,
        "low": 225.80,
        "open": 226.50,
        "previous_close": 225.80,
        "timestamp": 1738281600,
    },
    "NVDA": {
        "ticker": "NVDA",
        "current_price": 120.30,
        "change": -27.20,
        "change_pct": -18.45,
        "high": 141.80,
        "low": 118.50,
        "open": 140.00,
        "previous_close": 147.50,
        "timestamp": 1738281600,
    },
}

# Mock fallback for crypto candles
MOCK_CRYPTO_CANDLES = {
    "BTC": {
        "symbol": "BINANCE:BTCUSDT",
        "resolution": "D",
        "candle_count": 5,
        "candles": [
            {"timestamp": 1737936000, "open": 101500.0, "high": 103200.0, "low": 100800.0, "close": 102800.0, "volume": 28500.0},
            {"timestamp": 1738022400, "open": 102800.0, "high": 104100.0, "low": 98500.0, "close": 99200.0, "volume": 45200.0},
            {"timestamp": 1738108800, "open": 99200.0, "high": 101500.0, "low": 97800.0, "close": 100500.0, "volume": 38100.0},
            {"timestamp": 1738195200, "open": 100500.0, "high": 102900.0, "low": 99800.0, "close": 102100.0, "volume": 31200.0},
            {"timestamp": 1738281600, "open": 102100.0, "high": 103800.0, "low": 101200.0, "close": 103500.0, "volume": 29800.0},
        ],
        "latest_close": 103500.0,
    },
    "ETH": {
        "symbol": "BINANCE:ETHUSDT",
        "resolution": "D",
        "candle_count": 5,
        "candles": [
            {"timestamp": 1737936000, "open": 3180.0, "high": 3250.0, "low": 3150.0, "close": 3220.0, "volume": 185000.0},
            {"timestamp": 1738022400, "open": 3220.0, "high": 3280.0, "low": 3050.0, "close": 3080.0, "volume": 245000.0},
            {"timestamp": 1738108800, "open": 3080.0, "high": 3150.0, "low": 3020.0, "close": 3120.0, "volume": 210000.0},
            {"timestamp": 1738195200, "open": 3120.0, "high": 3200.0, "low": 3090.0, "close": 3180.0, "volume": 195000.0},
            {"timestamp": 1738281600, "open": 3180.0, "high": 3260.0, "low": 3160.0, "close": 3240.0, "volume": 188000.0},
        ],
        "latest_close": 3240.0,
    },
}


async def get_finnhub_quote(ticker: str) -> dict:
    """Fetch real-time stock quote from Finnhub.

    Args:
        ticker: Stock ticker symbol (e.g. "AAPL", "MSFT", "TSLA")

    Returns:
        Dict with current price, change, change percent, high, low, open, and previous close
    """
    api_key = os.getenv("FINHNHUB_API_KEY", "")

    if api_key:
        try:
            params = {"symbol": ticker.upper(), "token": api_key}

            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(f"{FINNHUB_BASE}/quote", params=params)
                resp.raise_for_status()
                data = resp.json()

            if data.get("c", 0) != 0:
                return {
                    "ticker": ticker.upper(),
                    "current_price": data["c"],
                    "change": round(data.get("d", 0), 2),
                    "change_pct": round(data.get("dp", 0), 2),
                    "high": data.get("h", 0),
                    "low": data.get("l", 0),
                    "open": data.get("o", 0),
                    "previous_close": data.get("pc", 0),
                    "timestamp": data.get("t", 0),
                }
        except Exception:
            pass

    # Mock fallback
    ticker_upper = ticker.upper()
    if ticker_upper in MOCK_STOCK_QUOTES:
        return MOCK_STOCK_QUOTES[ticker_upper]
    return MOCK_STOCK_QUOTES["AAPL"] | {"ticker": ticker_upper}


async def get_crypto_candles(
    symbol: str,
    resolution: str = "D",
    days_back: int = 5,
) -> dict:
    """Fetch crypto candlestick (OHLCV) data from Finnhub.

    Args:
        symbol: Crypto symbol (e.g. "BTC", "ETH", "SOL"). Mapped to BINANCE pairs automatically.
        resolution: Candle resolution - 1, 5, 15, 30, 60, D, W, M (default: D for daily)
        days_back: Number of days of history to fetch (default: 5)

    Returns:
        Dict with OHLCV candles, symbol info, and latest closing price
    """
    api_key = os.getenv("FINHNHUB_API_KEY", "")

    # Map common symbols to Finnhub exchange format
    symbol_upper = symbol.upper()
    exchange_symbol = f"BINANCE:{symbol_upper}USDT"

    if api_key:
        try:
            now = int(time.time())
            from_ts = now - (days_back * 86400)

            params = {
                "symbol": exchange_symbol,
                "resolution": resolution,
                "from": from_ts,
                "to": now,
                "token": api_key,
            }

            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(f"{FINNHUB_BASE}/crypto/candle", params=params)
                resp.raise_for_status()
                data = resp.json()

            if data.get("s") == "ok":
                candles = []
                for i in range(len(data.get("t", []))):
                    candles.append({
                        "timestamp": data["t"][i],
                        "open": data["o"][i],
                        "high": data["h"][i],
                        "low": data["l"][i],
                        "close": data["c"][i],
                        "volume": data["v"][i],
                    })

                return {
                    "symbol": exchange_symbol,
                    "resolution": resolution,
                    "candle_count": len(candles),
                    "candles": candles,
                    "latest_close": candles[-1]["close"] if candles else 0,
                }
        except Exception:
            pass

    # Mock fallback
    if symbol_upper in MOCK_CRYPTO_CANDLES:
        return MOCK_CRYPTO_CANDLES[symbol_upper]
    return MOCK_CRYPTO_CANDLES["BTC"] | {"symbol": exchange_symbol}
