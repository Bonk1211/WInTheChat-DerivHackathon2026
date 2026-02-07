"""Tool 2: Search market-moving news via NewsData.io."""

import logging
import os
from datetime import datetime

logger = logging.getLogger(__name__)

# Mock fallback data
MOCK_NEWS = {
    "NVDA": [
        {
            "article_id": "mock-nvda-001",
            "title": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
            "source": "Reuters",
            "published_at": "2025-01-27T14:30:00Z",
            "sentiment": "negative",
            "ai_summary": "Chinese AI startup DeepSeek released an open-source model rivaling GPT-4 performance at a fraction of the training cost, raising questions about the need for expensive NVIDIA chips.",
            "category": "technology",
        },
        {
            "article_id": "mock-nvda-002",
            "title": "Wall Street Analysts Debate NVIDIA Valuation After AI Cost Breakthrough",
            "source": "Bloomberg",
            "published_at": "2025-01-28T09:15:00Z",
            "sentiment": "negative",
            "ai_summary": "Multiple analysts downgraded NVIDIA citing potential demand reduction as DeepSeek demonstrates AI training efficiency gains.",
            "category": "business",
        },
        {
            "article_id": "mock-nvda-003",
            "title": "NVIDIA CEO Jensen Huang Responds to DeepSeek Concerns",
            "source": "CNBC",
            "published_at": "2025-01-29T16:00:00Z",
            "sentiment": "neutral",
            "ai_summary": "Jensen Huang argued that cheaper AI training would increase total AI demand, benefiting GPU makers in the long run.",
            "category": "technology",
        },
    ],
    "AAPL": [
        {
            "article_id": "mock-aapl-001",
            "title": "Apple Reports Record Q1 Revenue Driven by iPhone 16 Sales",
            "source": "CNBC",
            "published_at": "2025-01-30T20:00:00Z",
            "sentiment": "positive",
            "ai_summary": "Apple exceeded analyst expectations with $124B in quarterly revenue, driven by strong iPhone and services growth.",
            "category": "business",
        },
    ],
}


async def search_market_moving_news(ticker: str, timeframe: str = "7d") -> dict:
    """Search for market-moving news articles related to a ticker.

    Args:
        ticker: Stock ticker symbol
        timeframe: Lookback period (1d, 7d, 30d)

    Returns:
        Dict with list of news article metadata (title, sentiment, summary)
    """
    api_key = os.getenv("NEWSDATA_API_KEY", "")
    ticker_upper = ticker.upper()

    if not api_key:
        logger.warning("[NewsData] NEWSDATA_API_KEY not set — returning empty results")
        return {
            "ticker": ticker_upper,
            "timeframe": timeframe,
            "article_count": 0,
            "articles": [],
            "source": "none",
            "error": "NEWSDATA_API_KEY not configured",
        }

    try:
        from newsdataapi import NewsDataApiClient

        client = NewsDataApiClient(apikey=api_key)

        # Map ticker to search terms
        company_names = {
            "NVDA": "NVIDIA",
            "AAPL": "Apple",
            "TSLA": "Tesla",
            "MSFT": "Microsoft",
            "GOOGL": "Google Alphabet",
            "AMZN": "Amazon",
            "META": "Meta Facebook",
        }
        query = company_names.get(ticker_upper, ticker)

        response = client.news_api(
            q=f"{query} stock market",
            language="en",
            category="business,technology",
            size=5,
        )

        articles = []
        for article in (response.get("results") or []):
            articles.append({
                "article_id": article.get("article_id", ""),
                "title": article.get("title", ""),
                "source": article.get("source_name", ""),
                "published_at": article.get("pubDate", ""),
                "sentiment": article.get("sentiment", "neutral"),
                "ai_summary": article.get("ai_summary", article.get("description", "")[:200]),
                "category": (article.get("category") or ["general"])[0],
            })

        logger.info("[NewsData] API returned %d articles for ticker=%s", len(articles), ticker_upper)
        return {
            "ticker": ticker_upper,
            "timeframe": timeframe,
            "article_count": len(articles),
            "articles": articles,
            "source": "newsdata_api",
        }
    except Exception as e:
        logger.error("[NewsData] API request failed: %s — returning empty results", e)
        return {
            "ticker": ticker_upper,
            "timeframe": timeframe,
            "article_count": 0,
            "articles": [],
            "source": "api_error",
            "error": str(e),
        }
