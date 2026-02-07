"""Node B: News Correlation - Finds related news and verifies correlation."""

from langgraph_agent.graph.state import AnalysisState
from langgraph_agent.graph.mcp_client import call_mcp_tool
from langgraph_agent.graph.llm import get_llm_client, MODEL
from langgraph_agent.graph.prompts.correlation import CORRELATION_JUSTIFICATION_PROMPT


async def news_correlation(state: AnalysisState) -> dict:
    """Search for market-moving news and verify correlation with price anomaly."""
    ticker = state["ticker"]
    price_data = state.get("price_data", {})

    try:
        # Step 1: Search for news using MediaStack
        # Map ticker to company name for search
        company_names = {
            "NVDA": "NVIDIA",
            "AAPL": "Apple",
            "TSLA": "Tesla",
            "MSFT": "Microsoft",
            "GOOGL": "Google",
            "AMZN": "Amazon",
            "META": "Meta",
            "BTC": "Bitcoin",
        }
        keywords = company_names.get(ticker.upper(), ticker)

        news_result = await call_mcp_tool("search_mediastack_news", {
            "keywords": f"{keywords},stock",
            "categories": "business,technology",
            "limit": 5,
        })

        # Transform MediaStack format to expected format
        raw_articles = news_result.get("articles", [])
        articles = []
        for article in raw_articles:
            articles.append({
                "title": article.get("title", ""),
                "published_at": article.get("published_at", ""),
                "sentiment": "neutral",  # MediaStack doesn't provide sentiment
                "ai_summary": article.get("description", "")[:200],
                "source": article.get("source", ""),
            })

        if not articles:
            return {
                "news_articles": [],
                "correlation_result": {"correlation_score": 0, "strength": "None", "justification": "No news found"},
            }

        # Step 2: Verify correlation with top article
        top_article = articles[0]
        anomaly = price_data.get("anomaly", {})
        prices = price_data.get("prices", [])
        price_date = prices[-1]["date"] if prices else ""

        correlation = await call_mcp_tool("verify_correlation", {
            "price_event": {
                "ticker": ticker,
                "date": price_date,
                "change_pct": price_data.get("change_pct", 0),
                "zscore": anomaly.get("zscore", 0),
            },
            "news_event": {
                "title": top_article.get("title", ""),
                "published_at": top_article.get("published_at", ""),
                "sentiment": top_article.get("sentiment", "neutral"),
                "ai_summary": top_article.get("ai_summary", ""),
            },
        })

        # Step 3: Generate justification with Gemini
        client = get_llm_client()
        prompt = CORRELATION_JUSTIFICATION_PROMPT.format(
            ticker=ticker,
            change_pct=price_data.get("change_pct", 0),
            zscore=anomaly.get("zscore", 0),
            price_date=price_date,
            news_title=top_article.get("title", ""),
            news_source=top_article.get("source", ""),
            news_date=top_article.get("published_at", ""),
            sentiment=top_article.get("sentiment", ""),
            ai_summary=top_article.get("ai_summary", ""),
            correlation_score=correlation.get("correlation_score", 0),
            strength=correlation.get("strength", "Unknown"),
            temporal_score=correlation.get("temporal_score", 0),
            relevance_score=correlation.get("relevance_score", 0),
            magnitude_score=correlation.get("magnitude_score", 0),
        )

        response = await client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=200,
            temperature=0.3,
        )
        justification = response.choices[0].message.content or correlation.get("justification", "")
        correlation["ai_justification"] = justification

        # Broadcast event
        callback = state.get("event_callback")
        if callback:
            await callback({
                "event_type": "node_complete",
                "node": "news_correlation",
                "data": {
                    "ticker": ticker,
                    "change_pct": price_data.get("change_pct", 0),
                    "article_count": len(articles),
                    "top_article": top_article.get("title", ""),
                    "correlation_score": correlation.get("correlation_score", 0),
                    "strength": correlation.get("strength", ""),
                },
            })

        return {
            "news_articles": articles,
            "correlation_result": correlation,
        }
    except Exception as e:
        return {
            "news_articles": [],
            "correlation_result": {"correlation_score": 0, "strength": "Error", "justification": str(e)},
            "error": f"News correlation failed: {str(e)}",
        }
