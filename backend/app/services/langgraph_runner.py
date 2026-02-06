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


async def run_analysis(ticker: str, user_id: str, persona: str = "buffett") -> dict[str, Any]:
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

    # Save content drafts to Supabase
    drafts = result.get("content_drafts", [])
    saved_drafts = []
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()
        for draft in drafts:
            resp = sb.table("content_drafts").insert({
                "ticker": draft["ticker"],
                "event_summary": draft.get("event_summary", ""),
                "correlation_score": draft.get("correlation_score", 0),
                "correlation_justification": draft.get("correlation_justification", ""),
                "platform": draft["platform"],
                "persona": draft["persona"],
                "content": draft["content"],
                "status": "pending",
                "analysis_context": draft.get("analysis_context", {}),
            }).execute()
            if resp.data:
                saved_drafts.extend(resp.data)
    except Exception:
        # If Supabase fails, still return in-memory drafts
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
