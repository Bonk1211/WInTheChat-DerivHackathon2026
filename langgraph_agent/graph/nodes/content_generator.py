"""Node D: Content Generator - Creates social media posts in persona styles."""

import json
from langgraph_agent.graph.state import AnalysisState
from langgraph_agent.graph.prompts.personas import PERSONA_PROMPTS, CONTENT_GENERATION_PROMPT
from langgraph_agent.graph.mcp_client import call_mcp_tool
from langgraph_agent.graph.llm import get_llm_client, MODEL


async def _save_draft_to_supabase(draft: dict) -> str | None:
    """Attempt to save a content draft to Supabase via MCP. Returns None on failure."""
    try:
        # We'll save directly via the backend later; for now return a placeholder ID
        return None
    except Exception:
        return None


async def content_generator(state: AnalysisState) -> dict:
    """Generate social media content for each persona and platform.

    On retry (when correction_prompt is set by the fact-checker),
    the correction instructions are prepended to the generation prompt
    so the LLM knows exactly which facts to fix.
    """
    ticker = state["ticker"]
    persona_key = state.get("persona", "buffett")
    price_data = state.get("price_data", {})
    correlation = state.get("correlation_result", {})
    news_articles = state.get("news_articles", [])
    correction_prompt = state.get("correction_prompt", "")

    personas_to_generate = [persona_key] if persona_key != "all" else ["buffett", "trump", "burry"]
    drafts = []

    try:
        # Fetch deep dive for top article if available
        top_article = news_articles[0] if news_articles else {}
        key_details = top_article.get("ai_summary", "No additional details available.")

        article_id = top_article.get("article_id", "")
        if article_id:
            try:
                deep_dive = await call_mcp_tool("fetch_article_deep_dive", {"article_id": article_id})
                key_details = deep_dive.get("full_content", key_details)
            except Exception:
                pass

        event_summary = top_article.get("title", f"{ticker} price anomaly detected")

        client = get_llm_client()

        for persona in personas_to_generate:
            persona_config = PERSONA_PROMPTS.get(persona, PERSONA_PROMPTS["buffett"])

            prompt = CONTENT_GENERATION_PROMPT.format(
                ticker=ticker,
                change_pct=price_data.get("change_pct", 0),
                event_summary=event_summary,
                correlation_strength=correlation.get("strength", "Unknown"),
                correlation_score=correlation.get("correlation_score", 0),
                key_details=key_details[:500],
            )

            # If this is a retry, prepend correction instructions from the fact-checker
            if correction_prompt:
                prompt = correction_prompt + "\n\n" + prompt

            response = await client.chat.completions.create(
                model=MODEL,
                messages=[
                    {"role": "system", "content": persona_config["system"]},
                    {"role": "user", "content": prompt},
                ],
                max_tokens=600,
                temperature=0.7,
            )

            content_text = response.choices[0].message.content or "{}"

            # Parse JSON response
            try:
                # Strip markdown code blocks if present
                cleaned = content_text.strip()
                if cleaned.startswith("```"):
                    cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
                    cleaned = cleaned.rsplit("```", 1)[0]
                parsed = json.loads(cleaned)
            except json.JSONDecodeError:
                parsed = {"x_post": content_text[:280], "linkedin_post": content_text}

            # Create draft objects for each platform
            for platform in ["x", "linkedin"]:
                content_key = f"{platform}_post"
                drafts.append({
                    "ticker": ticker,
                    "event_summary": event_summary,
                    "correlation_score": correlation.get("correlation_score", 0),
                    "correlation_justification": correlation.get("ai_justification", correlation.get("justification", "")),
                    "platform": platform,
                    "persona": persona,
                    "content": parsed.get(content_key, "Content generation failed."),
                    "status": "pending",
                    "analysis_context": {
                        "price_change": price_data.get("change_pct", 0),
                        "zscore": price_data.get("anomaly", {}).get("zscore", 0),
                        "coaching_advice": state.get("coaching_advice", ""),
                    },
                })

        # Broadcast event
        callback = state.get("event_callback")
        if callback:
            await callback({
                "event_type": "content_ready",
                "node": "content_generator",
                "data": {
                    "ticker": ticker,
                    "change_pct": price_data.get("change_pct", 0),
                    "draft_count": len(drafts),
                    "personas": personas_to_generate,
                    "platforms": ["x", "linkedin"],
                },
            })

        return {"content_drafts": drafts}
    except Exception as e:
        return {
            "content_drafts": [],
            "error": f"Content generation failed: {str(e)}",
        }
