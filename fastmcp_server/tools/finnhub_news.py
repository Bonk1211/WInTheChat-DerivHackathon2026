"""Finnhub News tools: Company News & General Market News."""

import logging
import os
from datetime import datetime, timedelta

import httpx

logger = logging.getLogger(__name__)

FINNHUB_BASE = "https://finnhub.io/api/v1"

# Mock fallback data for company news
MOCK_COMPANY_NEWS = {
    "NVDA": [
        {
            "category": "technology",
            "datetime": 1739318400,
            "headline": "NVIDIA Reports Record Data Center Revenue Amid AI Boom",
            "id": 1001,
            "image": "",
            "related": "NVDA",
            "source": "Reuters",
            "summary": "NVIDIA's data center segment posted record quarterly revenue as demand for AI training chips continues to surge, with major cloud providers increasing orders for the company's H100 and upcoming Blackwell GPUs.",
            "url": "https://example.com/nvda-datacenter",
        },
        {
            "category": "technology",
            "datetime": 1739232000,
            "headline": "AI Chip Competition Heats Up as AMD and Intel Challenge NVIDIA",
            "id": 1002,
            "image": "",
            "related": "NVDA",
            "source": "Bloomberg",
            "summary": "AMD's MI300X and Intel's Gaudi 3 processors are gaining traction among enterprise customers, putting pressure on NVIDIA's dominant market position in the AI accelerator space.",
            "url": "https://example.com/ai-chip-competition",
        },
    ],
    "AAPL": [
        {
            "category": "technology",
            "datetime": 1739318400,
            "headline": "Apple's AI Strategy Takes Shape with New On-Device Features",
            "id": 2001,
            "image": "",
            "related": "AAPL",
            "source": "CNBC",
            "summary": "Apple unveiled new AI-powered features for iPhone and Mac that run entirely on-device, differentiating from cloud-dependent competitors and addressing privacy concerns.",
            "url": "https://example.com/apple-ai",
        },
    ],
    "TSLA": [
        {
            "category": "technology",
            "datetime": 1739318400,
            "headline": "Tesla Expands Robotaxi Program to Three New Cities",
            "id": 3001,
            "image": "",
            "related": "TSLA",
            "source": "Reuters",
            "summary": "Tesla announced plans to launch its autonomous ride-hailing service in Austin, Miami, and San Jose, building on its initial rollout in select California markets.",
            "url": "https://example.com/tesla-robotaxi",
        },
    ],
}

# Mock fallback data for general market news
MOCK_MARKET_NEWS = [
    {
        "category": "general",
        "datetime": 1739318400,
        "headline": "Federal Reserve Signals Patience on Rate Cuts Amid Strong Jobs Data",
        "id": 5001,
        "image": "",
        "related": "",
        "source": "Reuters",
        "summary": "Fed officials indicated they are in no rush to lower interest rates, citing a resilient labor market and persistent inflation pressures in the services sector.",
        "url": "https://example.com/fed-rates",
    },
    {
        "category": "general",
        "datetime": 1739232000,
        "headline": "S&P 500 Hits New All-Time High on Tech Earnings Optimism",
        "id": 5002,
        "image": "",
        "related": "",
        "source": "Bloomberg",
        "summary": "The S&P 500 closed at a record high, driven by strong earnings reports from major technology companies and optimism about continued AI infrastructure spending.",
        "url": "https://example.com/sp500-high",
    },
    {
        "category": "general",
        "datetime": 1739145600,
        "headline": "Oil Prices Rise on Middle East Supply Concerns",
        "id": 5003,
        "image": "",
        "related": "",
        "source": "Financial Times",
        "summary": "Crude oil prices climbed 2% as geopolitical tensions in the Middle East raised concerns about potential supply disruptions from the region.",
        "url": "https://example.com/oil-prices",
    },
]


async def get_finnhub_company_news(
    ticker: str,
    from_date: str | None = None,
    to_date: str | None = None,
) -> dict:
    """Fetch company-specific news from Finnhub.

    Args:
        ticker: Stock ticker symbol (e.g. "AAPL", "NVDA", "TSLA")
        from_date: Start date in YYYY-MM-DD format (default: today)
        to_date: End date in YYYY-MM-DD format (default: today)

    Returns:
        Dict with list of news articles including headline, summary, source, and datetime
    """
    api_key = os.getenv("FINHNHUB_API_KEY", "")
    ticker_upper = ticker.upper()
    today = datetime.now().strftime("%Y-%m-%d")
    from_d = from_date or today
    to_d = to_date or today

    if api_key:
        try:
            params = {
                "symbol": ticker_upper,
                "from": from_d,
                "to": to_d,
                "token": api_key,
            }
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(f"{FINNHUB_BASE}/company-news", params=params)
                resp.raise_for_status()
                data = resp.json()

            if isinstance(data, list) and len(data) > 0:
                articles = []
                for item in data[:10]:  # Limit to top 10
                    articles.append({
                        "category": item.get("category", ""),
                        "datetime": item.get("datetime", 0),
                        "headline": item.get("headline", ""),
                        "id": item.get("id", 0),
                        "image": item.get("image", ""),
                        "related": item.get("related", ticker_upper),
                        "source": item.get("source", ""),
                        "summary": item.get("summary", ""),
                        "url": item.get("url", ""),
                    })
                logger.info(
                    "[Finnhub] Company news returned %d articles for %s",
                    len(articles),
                    ticker_upper,
                )
                return {
                    "ticker": ticker_upper,
                    "from_date": from_d,
                    "to_date": to_d,
                    "article_count": len(articles),
                    "articles": articles,
                    "source": "finnhub_api",
                }
        except Exception as e:
            logger.error("[Finnhub] Company news request failed: %s", e)

    # Mock fallback
    mock = MOCK_COMPANY_NEWS.get(ticker_upper, MOCK_COMPANY_NEWS.get("NVDA", []))
    logger.info("[Finnhub] Using mock company news for %s (%d articles)", ticker_upper, len(mock))
    return {
        "ticker": ticker_upper,
        "from_date": from_d,
        "to_date": to_d,
        "article_count": len(mock),
        "articles": mock,
        "source": "mock",
    }


async def get_finnhub_market_news(category: str = "general") -> dict:
    """Fetch general market news from Finnhub.

    Args:
        category: News category - general, forex, crypto, or merger (default: general)

    Returns:
        Dict with list of general market news articles
    """
    api_key = os.getenv("FINHNHUB_API_KEY", "")

    if api_key:
        try:
            params = {"category": category, "token": api_key}
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(f"{FINNHUB_BASE}/news", params=params)
                resp.raise_for_status()
                data = resp.json()

            if isinstance(data, list) and len(data) > 0:
                articles = []
                for item in data[:5]:  # Limit to top 5
                    articles.append({
                        "category": item.get("category", category),
                        "datetime": item.get("datetime", 0),
                        "headline": item.get("headline", ""),
                        "id": item.get("id", 0),
                        "image": item.get("image", ""),
                        "related": item.get("related", ""),
                        "source": item.get("source", ""),
                        "summary": item.get("summary", ""),
                        "url": item.get("url", ""),
                    })
                logger.info(
                    "[Finnhub] Market news returned %d articles for category=%s",
                    len(articles),
                    category,
                )
                return {
                    "category": category,
                    "article_count": len(articles),
                    "articles": articles,
                    "source": "finnhub_api",
                }
        except Exception as e:
            logger.error("[Finnhub] Market news request failed: %s", e)

    # Mock fallback
    logger.info("[Finnhub] Using mock market news (%d articles)", len(MOCK_MARKET_NEWS))
    return {
        "category": category,
        "article_count": len(MOCK_MARKET_NEWS),
        "articles": MOCK_MARKET_NEWS,
        "source": "mock",
    }
