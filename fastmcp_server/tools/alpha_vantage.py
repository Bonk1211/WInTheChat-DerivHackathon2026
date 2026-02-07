"""Alpha Vantage tools: News Sentiment & Stock Quote."""

import logging
import os
import httpx

logger = logging.getLogger(__name__)

ALPHA_VANTAGE_BASE = "https://www.alphavantage.co/query"

# Mock fallback for news sentiment
MOCK_SENTIMENT = {
    "AAPL": {
        "ticker": "AAPL",
        "sentiment_score_avg": 0.25,
        "sentiment_label": "Somewhat-Bullish",
        "article_count": 3,
        "articles": [
            {
                "title": "Apple Reports Record Q1 Revenue Driven by iPhone 16 Sales",
                "source": "CNBC",
                "time_published": "20250130T200000",
                "sentiment_score": 0.45,
                "sentiment_label": "Bullish",
                "summary": "Apple exceeded analyst expectations with $124B in quarterly revenue.",
                "url": "https://example.com/apple-q1",
            },
            {
                "title": "Apple Intelligence Rollout Expands to More Devices",
                "source": "The Verge",
                "time_published": "20250129T140000",
                "sentiment_score": 0.30,
                "sentiment_label": "Somewhat-Bullish",
                "summary": "Apple's AI features are now available on more iPhone and Mac models.",
                "url": "https://example.com/apple-ai",
            },
            {
                "title": "Apple Faces Antitrust Scrutiny in EU Over App Store Policies",
                "source": "Reuters",
                "time_published": "20250128T100000",
                "sentiment_score": -0.15,
                "sentiment_label": "Somewhat-Bearish",
                "summary": "EU regulators continue to challenge Apple's App Store commission structure.",
                "url": "https://example.com/apple-eu",
            },
        ],
    },
    "NVDA": {
        "ticker": "NVDA",
        "sentiment_score_avg": -0.18,
        "sentiment_label": "Somewhat-Bearish",
        "article_count": 3,
        "articles": [
            {
                "title": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
                "source": "Reuters",
                "time_published": "20250127T143000",
                "sentiment_score": -0.45,
                "sentiment_label": "Bearish",
                "summary": "Chinese AI startup DeepSeek released a model rivaling GPT-4 at a fraction of the training cost.",
                "url": "https://example.com/deepseek-nvidia",
            },
            {
                "title": "NVIDIA Blackwell GPUs See Strong Demand Despite AI Cost Concerns",
                "source": "Bloomberg",
                "time_published": "20250128T091500",
                "sentiment_score": 0.20,
                "sentiment_label": "Somewhat-Bullish",
                "summary": "Cloud providers continue to place large orders for NVIDIA's latest Blackwell architecture.",
                "url": "https://example.com/nvidia-blackwell",
            },
            {
                "title": "Wall Street Debates NVIDIA Valuation After AI Efficiency Gains",
                "source": "CNBC",
                "time_published": "20250129T160000",
                "sentiment_score": -0.30,
                "sentiment_label": "Somewhat-Bearish",
                "summary": "Multiple analysts downgraded NVIDIA citing potential demand reduction.",
                "url": "https://example.com/nvidia-debate",
            },
        ],
    },
}

# Mock fallback for stock quote
MOCK_QUOTES = {
    "AAPL": {
        "ticker": "AAPL",
        "price": 227.10,
        "change": 1.30,
        "change_pct": "0.58%",
        "volume": 39000000,
        "high": 228.00,
        "low": 225.80,
        "previous_close": 225.80,
        "latest_trading_day": "2025-01-31",
    },
    "NVDA": {
        "ticker": "NVDA",
        "price": 120.30,
        "change": -27.20,
        "change_pct": "-18.45%",
        "volume": 680000000,
        "high": 141.80,
        "low": 118.50,
        "previous_close": 147.50,
        "latest_trading_day": "2025-01-28",
    },
}


async def get_news_sentiment(
    tickers: str,
    topics: str | None = None,
    time_from: str | None = None,
    sort: str = "LATEST",
    limit: int = 10,
) -> dict:
    """Fetch market news and sentiment data from Alpha Vantage.

    Returns news articles with per-ticker sentiment scores (bearish to bullish).

    Args:
        tickers: Comma-separated ticker symbols (e.g. "AAPL" or "COIN,CRYPTO:BTC,FOREX:USD")
        topics: Optional comma-separated topics filter (e.g. "technology,earnings,ipo,blockchain,financial_markets,economy_macro")
        time_from: Optional start time in YYYYMMDDTHHMM format (e.g. "20250101T0000")
        sort: Sort order - LATEST, EARLIEST, or RELEVANCE (default: LATEST)
        limit: Max results 1-1000 (default: 10)

    Returns:
        Dict with articles containing title, source, sentiment scores, and summaries
    """
    api_key = os.getenv("ALPHAADVANTAGE_API_KEY", "")

    if not api_key:
        logger.warning("[AlphaVantage] ALPHAADVANTAGE_API_KEY not set — returning empty results")
        return {
            "ticker": tickers,
            "sentiment_score_avg": 0.0,
            "sentiment_label": "Neutral",
            "article_count": 0,
            "articles": [],
            "source": "none",
            "error": "ALPHAADVANTAGE_API_KEY not configured",
        }

    try:
        params = {
            "function": "NEWS_SENTIMENT",
            "tickers": tickers,
            "sort": sort,
            "limit": min(limit, 1000),
            "apikey": api_key,
        }
        if topics:
            params["topics"] = topics
        if time_from:
            params["time_from"] = time_from

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(ALPHA_VANTAGE_BASE, params=params)
            resp.raise_for_status()
            data = resp.json()

        if "Information" in data:
            logger.error("[AlphaVantage] API rate limited: %s", data["Information"])
            return {
                "ticker": tickers,
                "sentiment_score_avg": 0.0,
                "sentiment_label": "Neutral",
                "article_count": 0,
                "articles": [],
                "source": "api_error",
                "error": data["Information"],
            }

        feed = data.get("feed", [])
        articles = []
        total_score = 0.0

        for item in feed[:limit]:
            # Get ticker-specific sentiment if available
            ticker_sentiments = item.get("ticker_sentiment", [])
            primary_ticker = tickers.split(",")[0].upper()
            ticker_score = None
            for ts in ticker_sentiments:
                if ts.get("ticker", "").upper() == primary_ticker:
                    ticker_score = float(ts.get("ticker_sentiment_score", 0))
                    break

            overall_score = float(item.get("overall_sentiment_score", 0))
            score = ticker_score if ticker_score is not None else overall_score
            total_score += score

            articles.append({
                "title": item.get("title", ""),
                "source": item.get("source", ""),
                "time_published": item.get("time_published", ""),
                "sentiment_score": round(score, 4),
                "sentiment_label": item.get("overall_sentiment_label", "Neutral"),
                "summary": item.get("summary", "")[:300],
                "url": item.get("url", ""),
            })

        avg_score = round(total_score / len(articles), 4) if articles else 0.0

        logger.info("[AlphaVantage] NEWS_SENTIMENT returned %d articles for tickers=%s", len(articles), tickers)
        return {
            "ticker": tickers,
            "sentiment_score_avg": avg_score,
            "sentiment_label": _score_to_label(avg_score),
            "article_count": len(articles),
            "articles": articles,
            "source": "alphavantage_api",
        }
    except Exception as e:
        logger.error("[AlphaVantage] NEWS_SENTIMENT request failed: %s — returning empty results", e)
        return {
            "ticker": tickers,
            "sentiment_score_avg": 0.0,
            "sentiment_label": "Neutral",
            "article_count": 0,
            "articles": [],
            "source": "api_error",
            "error": str(e),
        }


async def get_alpha_stock_quote(ticker: str) -> dict:
    """Fetch real-time stock quote from Alpha Vantage (GLOBAL_QUOTE endpoint).

    Args:
        ticker: Stock ticker symbol (e.g. "AAPL", "MSFT")

    Returns:
        Dict with price, change, volume, and trading day info
    """
    api_key = os.getenv("ALPHAADVANTAGE_API_KEY", "")
    ticker_upper = ticker.upper()

    if not api_key:
        logger.warning("[AlphaVantage] ALPHAADVANTAGE_API_KEY not set — returning empty results")
        return {
            "ticker": ticker_upper,
            "source": "none",
            "error": "ALPHAADVANTAGE_API_KEY not configured",
        }

    try:
        params = {
            "function": "GLOBAL_QUOTE",
            "symbol": ticker_upper,
            "apikey": api_key,
        }

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(ALPHA_VANTAGE_BASE, params=params)
            resp.raise_for_status()
            data = resp.json()

        if "Information" in data:
            logger.error("[AlphaVantage] API rate limited: %s", data["Information"])
            return {
                "ticker": ticker_upper,
                "source": "api_error",
                "error": data["Information"],
            }

        quote = data.get("Global Quote", {})
        if quote:
            logger.info("[AlphaVantage] GLOBAL_QUOTE returned data for ticker=%s", ticker_upper)
            return {
                "ticker": ticker_upper,
                "price": float(quote.get("05. price", 0)),
                "change": float(quote.get("09. change", 0)),
                "change_pct": quote.get("10. change percent", "0%"),
                "volume": int(quote.get("06. volume", 0)),
                "high": float(quote.get("03. high", 0)),
                "low": float(quote.get("04. low", 0)),
                "previous_close": float(quote.get("08. previous close", 0)),
                "latest_trading_day": quote.get("07. latest trading day", ""),
                "source": "alphavantage_api",
            }

        logger.warning("[AlphaVantage] GLOBAL_QUOTE returned empty data for ticker=%s", ticker_upper)
        return {
            "ticker": ticker_upper,
            "source": "api_error",
            "error": "No quote data returned",
        }
    except Exception as e:
        logger.error("[AlphaVantage] GLOBAL_QUOTE request failed: %s — returning empty results", e)
        return {
            "ticker": ticker_upper,
            "source": "api_error",
            "error": str(e),
        }


def _score_to_label(score: float) -> str:
    """Convert numeric sentiment score to label."""
    if score >= 0.35:
        return "Bullish"
    elif score >= 0.15:
        return "Somewhat-Bullish"
    elif score >= -0.15:
        return "Neutral"
    elif score >= -0.35:
        return "Somewhat-Bearish"
    else:
        return "Bearish"
