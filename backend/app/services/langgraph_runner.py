"""Service to run LangGraph analysis pipeline."""

import uuid
from typing import Any, Callable, Coroutine

from langgraph_agent.graph.builder import analysis_graph
from backend.app.ws.manager import manager


async def create_event_callback(task_id: str) -> Callable:
    """Create a callback that broadcasts events via WebSocket."""
    async def callback(event: dict[str, Any]):
        event["task_id"] = task_id
        await manager.broadcast(event)
    return callback


def _save_drafts(sb, drafts: list[dict], event_id: str | None = None, result: dict | None = None) -> list[dict]:
    """Save content drafts to Supabase, optionally linking to a market event.
    
    Includes fact-checking data (validation_logs, is_verified, retry_count) in analysis_context.
    """
    saved = []
    for draft in drafts:
        analysis_ctx = draft.get("analysis_context", {}).copy() if draft.get("analysis_context") else {}
        
        # Add fact-checking data from result if available
        if result:
            analysis_ctx["is_verified"] = result.get("is_verified", True)
            analysis_ctx["retry_count"] = result.get("retry_count", 0)
            analysis_ctx["validation_logs"] = result.get("validation_logs", [])
        
        row = {
            "ticker": draft["ticker"],
            "event_summary": draft.get("event_summary", ""),
            "correlation_score": draft.get("correlation_score", 0),
            "correlation_justification": draft.get("correlation_justification", ""),
            "platform": draft["platform"],
            "persona": draft["persona"],
            "content": draft["content"],
            "status": "pending",
            "analysis_context": analysis_ctx,
        }
        if event_id:
            row["event_id"] = event_id
        resp = sb.table("content_drafts").insert(row).execute()
        if resp.data:
            saved.extend(resp.data)
    return saved


def _save_newsletters(sb, result: dict, event_id: str, ticker: str, user_id: str = "all") -> list[dict]:
    """Create user_newsletters entries for specified user(s) from analysis results.

    Args:
        user_id: Specific user ID, or "all" to generate for all users (default: "all")
    """
    correlation = result.get("correlation_result", {})
    news = result.get("news_articles", [])
    coaching = result.get("coaching_advice", "")
    price_data = result.get("price_data", {})

    # Build headline from top news or event summary
    headline = ""
    if news and isinstance(news, list) and len(news) > 0:
        top = news[0] if isinstance(news[0], dict) else {}
        headline = top.get("title", top.get("headline", ""))
    if not headline:
        change = price_data.get("change_pct", 0)
        direction = "drops" if change < 0 else "surges"
        headline = f"{ticker} {direction} {abs(change):.1f}%"

    # Build summary from correlation justification
    summary = correlation.get("ai_justification", "") or correlation.get("justification", "")
    if not summary and news:
        top = news[0] if isinstance(news[0], dict) else {}
        summary = top.get("ai_summary", top.get("summary", "Market event detected."))

    score = correlation.get("composite_score", correlation.get("score", 0))
    change_pct = price_data.get("change_pct", 0)
    sentiment = "negative" if change_pct < 0 else "positive"

    # Coaching snippet: first 200 chars of coaching advice
    snippet = coaching[:200] if coaching else ""

    # Fact-checking metadata
    is_verified = result.get("is_verified", True)
    retry_count = result.get("retry_count", 0)
    validation_logs = result.get("validation_logs", [])

     # Get users based on user_id parameter
    if user_id == "all":
        users_resp = sb.table("users").select("id").execute()
        users = users_resp.data or []
    else:
        users = [{"id": user_id}]

    saved = []
    for user in users:
        row = {
            "user_id": user["id"],
            "event_id": event_id,
            "ticker": ticker,
            "headline": headline,
            "summary": summary,
            "correlation_score": score,
            "sentiment": sentiment,
            "coaching_snippet": snippet,
        }
        
        # Try to include fact-checking metadata if the column exists
        # (the table may not have been updated with the metadata column yet)
        try:
            metadata = {
                "is_verified": is_verified,
                "retry_count": retry_count,
                "validation_logs": validation_logs,
            }
            row["metadata"] = metadata
            resp = sb.table("user_newsletters").insert(row).execute()
            if resp.data:
                saved.extend(resp.data)
        except Exception as e:
            # If metadata column doesn't exist, insert without it
            if "metadata" in str(e):
                row_without_metadata = {k: v for k, v in row.items() if k != "metadata"}
                resp = sb.table("user_newsletters").insert(row_without_metadata).execute()
                if resp.data:
                    saved.extend(resp.data)
            else:
                raise  # Re-raise if it's a different error
    return saved


async def run_analysis(ticker: str, user_id: str, persona: str = "calm_analyst") -> dict[str, Any]:
    """Run the full LangGraph analysis pipeline."""
    task_id = str(uuid.uuid4())

    # Broadcast start event
    await manager.broadcast({
        "task_id": task_id,
        "event_type": "analysis_started",
        "data": {"ticker": ticker, "user_id": user_id, "persona": persona},
    })

    event_callback = await create_event_callback(task_id)

    # Run the graph
    result = await analysis_graph.ainvoke({
        "ticker": ticker,
        "user_id": user_id,
        "persona": persona,
        "task_id": task_id,
        "event_callback": event_callback,
    })

    # Save content drafts to Supabase (with fact-checking data)
    drafts = result.get("content_drafts", [])
    saved_drafts = []
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()
        saved_drafts = _save_drafts(sb, drafts, event_id=None, result=result)
    except Exception:
        saved_drafts = drafts

    # Broadcast completion
    await manager.broadcast({
        "task_id": task_id,
        "event_type": "analysis_complete",
        "data": {
            "ticker": ticker,
            "is_anomaly": result.get("is_anomaly", False),
            "correlation": result.get("correlation_result", {}),
            "coaching_advice": result.get("coaching_advice", ""),
            "draft_count": len(saved_drafts),
        },
    })

    return {
        "task_id": task_id,
        "ticker": ticker,
        "is_anomaly": result.get("is_anomaly", False),
        "price_data": result.get("price_data", {}),
        "correlation_result": result.get("correlation_result", {}),
        "coaching_advice": result.get("coaching_advice", ""),
        "content_drafts": saved_drafts,
        "error": result.get("error"),
    }


async def run_analysis_with_event(
    ticker: str,
    user_id: str,
    persona: str = "calm_analyst",
    event_id: str = "",
    change_pct: float = 0.0,
) -> dict[str, Any]:
    """Run analysis pipeline linked to a market event. Saves drafts and newsletters."""
    task_id = str(uuid.uuid4())

    # Update market_events with task_id
    from backend.app.services.supabase_client import get_supabase
    sb = get_supabase()
    sb.table("market_events").update({"task_id": task_id}).eq("id", event_id).execute()

    # Broadcast start event
    await manager.broadcast({
        "task_id": task_id,
        "event_type": "analysis_started",
        "data": {
            "ticker": ticker,
            "user_id": user_id,
            "persona": persona,
            "event_id": event_id,
            "change_pct": change_pct,
        },
    })

    event_callback = await create_event_callback(task_id)

    # Run the graph with force_anomaly for manual event triggers
    result = await analysis_graph.ainvoke({
        "ticker": ticker,
        "user_id": user_id,
        "persona": persona,
        "task_id": task_id,
        "event_callback": event_callback,
        "force_anomaly": True,  # Force pipeline to run for manual triggers
        "manual_change_pct": change_pct,
    })

    drafts = result.get("content_drafts", [])
    is_anomaly = result.get("is_anomaly", False)

    # Save content drafts linked to event (with fact-checking data)
    saved_drafts = _save_drafts(sb, drafts, event_id=event_id, result=result)

    # Create newsletter entries for specified user(s) (only if anomaly detected)
    saved_newsletters = []
    if is_anomaly:
        saved_newsletters = _save_newsletters(sb, result, event_id=event_id, ticker=ticker, user_id=user_id)

    # Broadcast completion with event context
    await manager.broadcast({
        "task_id": task_id,
        "event_type": "analysis_complete",
        "data": {
            "ticker": ticker,
            "event_id": event_id,
            "change_pct": result.get("price_data", {}).get("change_pct", 0),
            "is_anomaly": result.get("is_anomaly", False),
            "correlation": result.get("correlation_result", {}),
            "coaching_advice": result.get("coaching_advice", ""),
            "draft_count": len(saved_drafts),
            "newsletter_count": len(saved_newsletters),
            "content_drafts": saved_drafts,
        },
    })

    return {
        "task_id": task_id,
        "event_id": event_id,
        "ticker": ticker,
        "is_anomaly": result.get("is_anomaly", False),
        "price_data": result.get("price_data", {}),
        "correlation_result": result.get("correlation_result", {}),
        "coaching_advice": result.get("coaching_advice", ""),
        "content_drafts": saved_drafts,
        "newsletters": saved_newsletters,
        "error": result.get("error"),
    }
