"""MediaStack tool: General news search and retrieval."""

import logging
import os
import httpx

logger = logging.getLogger(__name__)

MEDIASTACK_BASE = "http://api.mediastack.com/v1/news"

# Mock fallback data
MOCK_NEWS = {
    "technology": {
        "keywords": "technology",
        "article_count": 3,
        "articles": [
            {
                "title": "AI Spending Surge: Tech Giants Pour Billions Into Infrastructure",
                "source": "TechCrunch",
                "author": "Sarah Chen",
                "description": "Major tech companies announce record capital expenditure plans for AI data centers and GPU clusters.",
                "url": "https://example.com/ai-spending",
                "category": "technology",
                "published_at": "2025-01-30T14:00:00+00:00",
                "country": "us",
                "language": "en",
            },
            {
                "title": "Open Source AI Models Challenge Big Tech Dominance",
                "source": "Wired",
                "author": "Mike Johnson",
                "description": "A wave of open-source AI models is reshaping the competitive landscape in artificial intelligence.",
                "url": "https://example.com/open-source-ai",
                "category": "technology",
                "published_at": "2025-01-29T10:30:00+00:00",
                "country": "us",
                "language": "en",
            },
            {
                "title": "Quantum Computing Milestone Achieved by Research Team",
                "source": "Nature News",
                "author": "Dr. Lisa Park",
                "description": "Researchers demonstrate a new error correction method that brings practical quantum computing closer.",
                "url": "https://example.com/quantum-milestone",
                "category": "technology",
                "published_at": "2025-01-28T08:15:00+00:00",
                "country": "gb",
                "language": "en",
            },
        ],
    },
    "business": {
        "keywords": "business",
        "article_count": 3,
        "articles": [
            {
                "title": "Federal Reserve Signals Potential Rate Cuts Amid Economic Slowdown",
                "source": "Reuters",
                "author": "David Lee",
                "description": "Fed officials hint at possible interest rate reductions as inflation shows signs of easing.",
                "url": "https://example.com/fed-rates",
                "category": "business",
                "published_at": "2025-01-31T16:00:00+00:00",
                "country": "us",
                "language": "en",
            },
            {
                "title": "Global Markets Rally on Positive Economic Data",
                "source": "Bloomberg",
                "author": "Anna Roberts",
                "description": "Stock markets worldwide surge following better-than-expected employment and manufacturing data.",
                "url": "https://example.com/markets-rally",
                "category": "business",
                "published_at": "2025-01-30T09:00:00+00:00",
                "country": "us",
                "language": "en",
            },
            {
                "title": "Major Merger Announced in Semiconductor Industry",
                "source": "Financial Times",
                "author": "James Wu",
                "description": "Two leading chip makers announce a $50B merger deal pending regulatory approval.",
                "url": "https://example.com/chip-merger",
                "category": "business",
                "published_at": "2025-01-29T12:45:00+00:00",
                "country": "gb",
                "language": "en",
            },
        ],
    },
}


async def search_mediastack_news(
    keywords: str,
    categories: str | None = None,
    countries: str = "us",
    languages: str = "en",
    sort: str = "published_desc",
    limit: int = 10,
) -> dict:
    """Search for news articles using MediaStack API.

    Broad news retrieval across global sources with keyword, category, and geographic filtering.

    Args:
        keywords: Search keywords, comma-separated. Prefix with - to exclude (e.g. "stocks,-crypto")
        categories: Optional categories filter: general, business, entertainment, health, science, sports, technology
        countries: Country codes, comma-separated (default: "us"). E.g. "us,gb,de"
        languages: Language codes, comma-separated (default: "en"). E.g. "en,fr"
        sort: Sort order - published_desc (default), published_asc, or popularity
        limit: Results per page, 1-100 (default: 10)

    Returns:
        Dict with matching news articles including title, source, description, and metadata
    """
    api_key = os.getenv("MEDIASTACK_API_KEY", "")

    if not api_key:
        logger.warning("[MediaStack] MEDIASTACK_API_KEY not set — returning empty results")
        return {
            "keywords": keywords,
            "article_count": 0,
            "articles": [],
            "source": "none",
            "error": "MEDIASTACK_API_KEY not configured",
        }

    try:
        params = {
            "access_key": api_key,
            "keywords": keywords,
            "countries": countries,
            "languages": languages,
            "sort": sort,
            "limit": min(limit, 100),
        }
        if categories:
            params["categories"] = categories

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(MEDIASTACK_BASE, params=params)
            resp.raise_for_status()
            data = resp.json()

        if "error" in data:
            error_msg = data["error"].get("message", "API error")
            logger.error("[MediaStack] API returned error: %s", error_msg)
            return {
                "keywords": keywords,
                "article_count": 0,
                "articles": [],
                "source": "api_error",
                "error": error_msg,
            }

        articles = []
        for item in data.get("data", []):
            articles.append({
                "title": item.get("title", ""),
                "source": item.get("source", ""),
                "author": item.get("author", ""),
                "description": item.get("description", ""),
                "url": item.get("url", ""),
                "category": item.get("category", "general"),
                "published_at": item.get("published_at", ""),
                "country": item.get("country", ""),
                "language": item.get("language", ""),
            })

        logger.info("[MediaStack] API returned %d articles for keywords=%r", len(articles), keywords)
        return {
            "keywords": keywords,
            "article_count": len(articles),
            "articles": articles,
            "source": "mediastack_api",
        }
    except Exception as e:
        logger.error("[MediaStack] API request failed: %s — returning empty results", e)
        return {
            "keywords": keywords,
            "article_count": 0,
            "articles": [],
            "source": "api_error",
            "error": str(e),
        }
