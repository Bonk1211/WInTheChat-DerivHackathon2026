"""Tool 3: Fetch full article content for persona content generation."""

import os
import httpx

# Mock full articles
MOCK_ARTICLES = {
    "mock-nvda-001": {
        "article_id": "mock-nvda-001",
        "title": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
        "source": "Reuters",
        "published_at": "2025-01-27T14:30:00Z",
        "full_content": (
            "Chinese AI startup DeepSeek has released an open-source large language model that "
            "rivals OpenAI's GPT-4 in benchmark performance, but was trained at a fraction of the cost. "
            "The model, called DeepSeek-R1, reportedly cost only $5.6 million to train compared to the "
            "estimated $100+ million for GPT-4. This breakthrough has sent shockwaves through the "
            "semiconductor industry, with NVIDIA shares dropping over 15% in a single session. "
            "Investors fear that the massive capital expenditure planned by hyperscalers for AI "
            "infrastructure may be reduced if AI models can be trained more efficiently. "
            "DeepSeek's approach uses a mixture-of-experts architecture and novel training techniques "
            "that dramatically reduce the number of GPU hours required. Industry experts note this "
            "could be the most significant disruption to the AI chip market since the transformer "
            "architecture was introduced in 2017."
        ),
        "key_entities": ["DeepSeek", "NVIDIA", "OpenAI", "GPT-4", "Jensen Huang"],
        "key_figures": {"training_cost": "$5.6M", "nvidia_drop": "-15%", "gpt4_cost": "$100M+"},
    },
    "mock-nvda-002": {
        "article_id": "mock-nvda-002",
        "title": "Wall Street Analysts Debate NVIDIA Valuation After AI Cost Breakthrough",
        "source": "Bloomberg",
        "published_at": "2025-01-28T09:15:00Z",
        "full_content": (
            "Multiple Wall Street analysts have weighed in on NVIDIA's valuation following "
            "DeepSeek's demonstration that competitive AI models can be built with significantly "
            "fewer GPUs. Morgan Stanley maintained its overweight rating, arguing that lower AI "
            "costs will expand the total addressable market. However, New Street Research downgraded "
            "NVIDIA to neutral, citing concerns about near-term demand impacts. The debate centers "
            "on whether cheaper AI training creates more demand (Jevons paradox) or reduces the "
            "need for NVIDIA's premium hardware."
        ),
        "key_entities": ["NVIDIA", "Morgan Stanley", "New Street Research", "DeepSeek"],
        "key_figures": {"analyst_upgrades": 12, "analyst_downgrades": 5},
    },
    "mock-nvda-003": {
        "article_id": "mock-nvda-003",
        "title": "NVIDIA CEO Jensen Huang Responds to DeepSeek Concerns",
        "source": "CNBC",
        "published_at": "2025-01-29T16:00:00Z",
        "full_content": (
            "Speaking at a technology conference, NVIDIA CEO Jensen Huang addressed investor "
            "concerns about DeepSeek's efficient AI training methods. Huang argued that history "
            "shows when computing becomes cheaper, total demand increases dramatically - a concept "
            "known as Jevons paradox. He pointed to the company's data center revenue growth and "
            "upcoming Blackwell architecture as evidence of sustained demand."
        ),
        "key_entities": ["Jensen Huang", "NVIDIA", "DeepSeek", "Blackwell"],
        "key_figures": {"data_center_growth": "150% YoY"},
    },
    "mock-aapl-001": {
        "article_id": "mock-aapl-001",
        "title": "Apple Reports Record Q1 Revenue Driven by iPhone 16 Sales",
        "source": "CNBC",
        "published_at": "2025-01-30T20:00:00Z",
        "full_content": (
            "Apple Inc. reported quarterly revenue of $124 billion, exceeding analyst expectations "
            "of $118 billion. The strong results were driven by robust iPhone 16 sales, particularly "
            "in emerging markets, and continued growth in the services division which hit an "
            "all-time high of $23.5 billion."
        ),
        "key_entities": ["Apple", "iPhone 16", "Tim Cook"],
        "key_figures": {"revenue": "$124B", "services_revenue": "$23.5B"},
    },
}


async def fetch_article_deep_dive(article_id: str) -> dict:
    """Fetch full article content for deep analysis and content generation.

    Args:
        article_id: The article ID from search_market_moving_news results

    Returns:
        Dict with full article content, key entities, and key figures
    """
    # Try live API first
    api_key = os.getenv("NEWSDATA_API_KEY", "")
    if api_key and not article_id.startswith("mock-"):
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get(
                    "https://newsdata.io/api/1/content",
                    params={"apikey": api_key, "id": article_id},
                    timeout=10,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    if data.get("results"):
                        article = data["results"][0]
                        return {
                            "article_id": article_id,
                            "title": article.get("title", ""),
                            "source": article.get("source_name", ""),
                            "published_at": article.get("pubDate", ""),
                            "full_content": article.get("content", article.get("description", "")),
                            "key_entities": article.get("ai_tag", []),
                            "key_figures": {},
                        }
        except Exception:
            pass

    # Mock fallback
    if article_id in MOCK_ARTICLES:
        return MOCK_ARTICLES[article_id]

    return {
        "article_id": article_id,
        "title": "Article not found",
        "source": "Unknown",
        "published_at": "",
        "full_content": "Article content unavailable. Using summary for analysis.",
        "key_entities": [],
        "key_figures": {},
    }
