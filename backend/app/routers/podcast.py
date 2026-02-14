"""Podcast endpoints - daily market briefing generation and playback."""

import asyncio
import logging

import base64
import io
import json
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

router = APIRouter(tags=["podcast"])
logger = logging.getLogger(__name__)


class PodcastGenerateRequest(BaseModel):
    user_id: str
    tickers: list[str] | None = None
    voice: str = "Kore"


class PodcastResponse(BaseModel):
    id: str
    script: str
    date: str
    event_count: int
    duration_estimate: str
    tickers: list[str]
    news_data: list[dict] = []
    key_takeaways: list[str] = []
    chapters: list[dict] = []
    cached: bool = False


@router.post("/podcast/generate", response_model=PodcastResponse)
async def generate_podcast(body: PodcastGenerateRequest):
    """Generate (or return cached) daily podcast for a user.

    Checks Supabase for an existing podcast for today. If not found,
    fetches Finnhub news for the user's favourite assets, generates a
    podcast script via Gemini LLM, converts to audio via Gemini TTS,
    and saves to Supabase.
    """
    from backend.app.services.podcast import get_or_generate_daily_podcast

    user_name = "trader"
    user_favorites: list[str] = []
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()
        actual_user_id = body.user_id
        if body.user_id == "demo-user":
            user_resp = sb.table("users").select("id, name, favorite_assets").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
                user_name = user_resp.data.get("name", "trader")
                user_favorites = user_resp.data.get("favorite_assets") or []
        else:
            user_resp = sb.table("users").select("name, favorite_assets").eq("id", body.user_id).single().execute()
            if user_resp.data:
                user_name = user_resp.data.get("name", "trader")
                user_favorites = user_resp.data.get("favorite_assets") or []
    except Exception:
        actual_user_id = body.user_id

    # Use explicit tickers from request, else user favourites, else service default
    effective_tickers = body.tickers or user_favorites or None

    try:
        result = await get_or_generate_daily_podcast(
            user_id=actual_user_id,
            tickers=effective_tickers,
            voice=body.voice,
            user_name=user_name,
        )
        return PodcastResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Podcast generation failed: {str(e)}")


@router.post("/podcast/generate/stream")
async def generate_podcast_stream(body: PodcastGenerateRequest):
    """Generate podcast with real-time SSE progress updates.

    Streams progress events like:
      data: {"step": "Fetching market news", "pct": 10}
    Final event contains the full podcast result:
      data: {"step": "Complete", "pct": 100, "result": {...}}
    """
    from backend.app.services.podcast import get_or_generate_daily_podcast

    progress_queue: asyncio.Queue = asyncio.Queue()

    def on_progress(step: str, pct: int) -> None:
        progress_queue.put_nowait({"step": step, "pct": pct})

    user_name = "trader"
    user_favorites: list[str] = []
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()
        actual_user_id = body.user_id
        if body.user_id == "demo-user":
            user_resp = sb.table("users").select("id, name, favorite_assets").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
                user_name = user_resp.data.get("name", "trader")
                user_favorites = user_resp.data.get("favorite_assets") or []
        else:
            user_resp = sb.table("users").select("name, favorite_assets").eq("id", body.user_id).single().execute()
            if user_resp.data:
                user_name = user_resp.data.get("name", "trader")
                user_favorites = user_resp.data.get("favorite_assets") or []
    except Exception:
        actual_user_id = body.user_id

    # Use explicit tickers from request, else user favourites, else service default
    effective_tickers = body.tickers or user_favorites or None

    async def event_generator():
        # Start the generation task in the background
        gen_task = asyncio.create_task(
            get_or_generate_daily_podcast(
                user_id=actual_user_id,
                tickers=effective_tickers,
                voice=body.voice,
                user_name=user_name,
                on_progress=on_progress,
            )
        )

        last_pct = -1
        while not gen_task.done():
            try:
                msg = await asyncio.wait_for(progress_queue.get(), timeout=1.0)
                if msg["pct"] != last_pct:
                    last_pct = msg["pct"]
                    yield {"data": json.dumps(msg)}
            except asyncio.TimeoutError:
                # Send heartbeat to keep connection alive
                continue

        # Drain remaining progress events
        while not progress_queue.empty():
            msg = progress_queue.get_nowait()
            yield {"data": json.dumps(msg)}

        # Get the result (or raise if failed)
        try:
            result = gen_task.result()
            yield {"data": json.dumps({"step": "Complete", "pct": 100, "result": result})}
        except Exception as e:
            yield {"data": json.dumps({"step": "Error", "pct": -1, "error": str(e)})}

    return EventSourceResponse(event_generator())


@router.get("/podcast/history")
async def get_podcast_history(
    user_id: str | None = Query(None, description="User ID (optional)"),
    limit: int = Query(30, description="Maximum number of podcasts to return"),
):
    """Get podcast history.

    Returns list of all past podcasts, ordered by date descending (newest first).
    If user_id is provided, filters by that user. Otherwise returns all podcasts.
    """
    from backend.app.services.supabase_client import get_supabase
    
    actual_user_id = user_id
    try:
        if user_id == "demo-user":
            sb = get_supabase()
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
    except Exception:
        pass

    try:
        sb = get_supabase()
        query = (
            sb.table("daily_podcasts")
            .select("id, podcast_date, tickers, event_count, duration_estimate, created_at")
            .order("podcast_date", desc=True)
            .limit(limit)
        )

        if actual_user_id:
            query = query.eq("user_id", actual_user_id)
            
        resp = query.execute()
        
        podcasts = []
        for row in resp.data or []:
            podcasts.append({
                "id": row.get("id", ""),
                "date": row.get("podcast_date", ""),
                "tickers": row.get("tickers", []),
                "event_count": row.get("event_count", 0),
                "duration_estimate": row.get("duration_estimate", ""),
                "created_at": row.get("created_at", ""),
            })
        
        return {"podcasts": podcasts, "count": len(podcasts)}
    except Exception as e:
        logger.error("[Podcast] Failed to fetch history: %s", e)
        raise HTTPException(status_code=500, detail="Failed to fetch podcast history")


@router.get("/podcast/daily")
async def get_daily_podcast(
    user_id: str | None = Query(None, description="User ID"),
    date: str | None = Query(None, description="Date in YYYY-MM-DD format (defaults to today)"),
    podcast_id: str | None = Query(None, description="Specific podcast ID to fetch"),
):
    """Get podcast metadata.

    Can fetch by:
    1. podcast_id (returns specific podcast)
    2. user_id + date (returns that user's podcast for that date)
    """
    from backend.app.services.podcast import load_podcast_from_supabase
    
    actual_user_id = user_id
    if user_id == "demo-user":
        try:
            from backend.app.services.supabase_client import get_supabase
            sb = get_supabase()
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
        except Exception:
            pass

    if not podcast_id and not actual_user_id:
        raise HTTPException(status_code=400, detail="Must provide either podcast_id or user_id")

    cached = await load_podcast_from_supabase(user_id=actual_user_id, date=date, podcast_id=podcast_id)
    if not cached:
        raise HTTPException(status_code=404, detail="No podcast found")

    news_data_raw = cached.get("news_data", "[]")
    news_data = json.loads(news_data_raw) if isinstance(news_data_raw, str) else news_data_raw
    kt_raw = cached.get("key_takeaways", "[]")
    key_takeaways = json.loads(kt_raw) if isinstance(kt_raw, str) else (kt_raw or [])
    ch_raw = cached.get("chapters", "[]")
    chapters = json.loads(ch_raw) if isinstance(ch_raw, str) else (ch_raw or [])

    return {
        "id": cached.get("id", ""),
        "script": cached.get("script", ""),
        "date": cached.get("podcast_date", ""),
        "event_count": cached.get("event_count", 0),
        "duration_estimate": cached.get("duration_estimate", ""),
        "tickers": cached.get("tickers", []),
        "news_data": news_data,
        "key_takeaways": key_takeaways,
        "chapters": chapters,
    }


@router.delete("/podcast/cache")
async def clear_podcast_cache(
    user_id: str = Query(..., description="User ID"),
    date: str | None = Query(None, description="Date in YYYY-MM-DD format (defaults to today)"),
):
    """Clear cached podcast for testing/debugging"""
    from backend.app.services.supabase_client import get_supabase
    from datetime import datetime
    
    try:
        supabase = get_supabase()
        target_date = date or datetime.now().strftime("%Y-%m-%d")
        result = supabase.table("daily_podcasts")\
            .select("id, podcast_date, tickers, event_count, created_at, news_data")\
            .eq("user_id", user_id)\
            .eq("podcast_date", target_date)\
            .execute()
        
        if not result.data:
            return {"message": "No cached podcast found", "date": target_date}
        
        cached_info = result.data[0]
        news_data_preview = cached_info.get("news_data", "[]")[:200] if cached_info.get("news_data") else "None"
        supabase.table("daily_podcasts")\
            .delete()\
            .eq("user_id", user_id)\
            .eq("podcast_date", target_date)\
            .execute()
        
        return {
            "message": "Cached podcast cleared",
            "date": target_date,
            "was_cached": {
                "tickers": cached_info.get("tickers"),
                "event_count": cached_info.get("event_count"),
                "created_at": cached_info.get("created_at"),
                "news_data_preview": news_data_preview,
            }
        }
    except Exception as e:
        logger.error(f"Failed to clear cache: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/podcast/daily/audio")
async def get_podcast_audio(
    user_id: str | None = Query(None, description="User ID"),
    date: str | None = Query(None, description="Date in YYYY-MM-DD format (defaults to today)"),
    podcast_id: str | None = Query(None, description="Specific podcast ID to fetch"),
):
    """Stream the podcast audio as a WAV file.

    Tries Supabase first via ID or user+date, then falls back to in-memory cache.
    """
    from backend.app.services.podcast import load_podcast_from_supabase, get_cached_audio
    
    actual_user_id = user_id
    if user_id == "demo-user":
        try:
            from backend.app.services.supabase_client import get_supabase
            sb = get_supabase()
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
        except Exception:
            pass

    # Try Supabase first (by ID or user+date)
    cached = await load_podcast_from_supabase(user_id=actual_user_id, date=date, podcast_id=podcast_id)
    if cached:
        audio_b64 = cached.get("audio_base64")
        if audio_b64:
            try:
                audio_bytes = base64.b64decode(audio_b64)
                return StreamingResponse(
                    io.BytesIO(audio_bytes),
                    media_type="audio/wav",
                    headers={"Content-Disposition": "inline; filename=podcast.wav"},
                )
            except Exception:
                pass

    # Fallback to memory cache (only works for current user/session)
    if actual_user_id:
        mem_audio = get_cached_audio(actual_user_id, date)
        if mem_audio:
            return StreamingResponse(
                io.BytesIO(mem_audio),
                media_type="audio/wav",
                headers={"Content-Disposition": "inline; filename=podcast.wav"},
            )

    raise HTTPException(status_code=404, detail="No podcast found")
