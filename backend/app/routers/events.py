"""Events endpoints - manual market event trigger and listing."""

from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Query
from pydantic import BaseModel

router = APIRouter(tags=["events"])

EventType = Literal["price_drop", "price_spike", "volume_surge"]


class EventTriggerRequest(BaseModel):
    ticker: str
    event_type: EventType = "price_drop"
    change_pct: float
    timeframe: str = "2h"
    threshold: float | None = None
    price_at_trigger: float | None = None


class EventTriggerResponse(BaseModel):
    event_id: str
    task_id: str
    status: str


@router.post("/events/trigger", response_model=EventTriggerResponse)
async def trigger_event(
    body: EventTriggerRequest,
    background_tasks: BackgroundTasks,
    user_id: str = Query("demo-user", description="User ID for personalization. Use 'all' to generate newsletters for all users."),
    persona: str = Query("calm_analyst", description="Persona: calm_analyst, data_nerd, trading_coach, or all"),
):
    """Manually trigger a market event. Creates event record, runs analysis pipeline, generates newsletters for specified user(s) and content drafts."""
    from backend.app.services.supabase_client import get_supabase
    from backend.app.services.langgraph_runner import run_analysis_with_event

    sb = get_supabase()

    # 1. Create market_events record
    event_row = {
        "ticker": body.ticker,
        "event_type": body.event_type,
        "change_pct": body.change_pct,
        "threshold": body.threshold or _default_threshold(body.event_type),
        "timeframe": body.timeframe,
        "price_at_trigger": body.price_at_trigger,
        "metadata": {},
        "status": "detected",
    }
    resp = sb.table("market_events").insert(event_row).execute()
    event_id = resp.data[0]["id"]

    # 2. Kick off analysis in background
    async def _run():
        try:
            print(f"[EVENT] Starting analysis for event {event_id}")
            sb.table("market_events").update({"status": "processing"}).eq("id", event_id).execute()
            result = await run_analysis_with_event(
                ticker=body.ticker,
                user_id=user_id,
                persona=persona,
                event_id=event_id,
                change_pct=body.change_pct,
            )
            print(f"[EVENT] Analysis complete. Drafts: {len(result.get('content_drafts', []))}, Newsletters: {len(result.get('newsletters', []))}")
            sb.table("market_events").update({"status": "completed"}).eq("id", event_id).execute()
        except Exception as e:
            print(f"[EVENT] ERROR in event {event_id}: {str(e)}")
            import traceback
            traceback.print_exc()
            sb.table("market_events").update({
                "status": "failed",
                "metadata": {"error": str(e)},
            }).eq("id", event_id).execute()

    background_tasks.add_task(_run)

    return EventTriggerResponse(event_id=event_id, task_id=event_id, status="processing")


@router.get("/events")
async def list_events(
    status: str | None = Query(None, description="Filter by status"),
    ticker: str | None = Query(None, description="Filter by ticker"),
    limit: int = Query(20, le=50),
):
    """List recent market events."""
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()

        query = sb.table("market_events").select("*").order("created_at", desc=True).limit(limit)
        if status:
            query = query.eq("status", status)
        if ticker:
            query = query.eq("ticker", ticker)

        resp = query.execute()
        return {"events": resp.data or []}
    except Exception:
        return {"events": []}


@router.get("/events/{event_id}")
async def get_event(event_id: str):
    """Get event details including linked content drafts and newsletters."""
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()

        event_resp = sb.table("market_events").select("*").eq("id", event_id).single().execute()
        drafts_resp = sb.table("content_drafts").select("*").eq("event_id", event_id).execute()
        newsletters_resp = sb.table("user_newsletters").select("*").eq("event_id", event_id).execute()

        return {
            "event": event_resp.data,
            "content_drafts": drafts_resp.data or [],
            "newsletters": newsletters_resp.data or [],
        }
    except Exception as e:
        return {"error": str(e)}


def _default_threshold(event_type: str) -> float:
    """Return default threshold based on event type."""
    return {
        "price_drop": -10.0,
        "price_spike": 10.0,
        "volume_surge": 200.0,
    }.get(event_type, 0.0)
