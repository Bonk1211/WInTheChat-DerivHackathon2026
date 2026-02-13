"""Podcast endpoints - daily market briefing generation and playback."""

import base64
import io
import json
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

router = APIRouter(tags=["podcast"])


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
    fetches Finnhub news, generates a podcast script via Gemini LLM,
    converts to audio via Gemini TTS, and saves to Supabase.
    """
    from backend.app.services.podcast import get_or_generate_daily_podcast

    # Resolve user name for personalization
    user_name = "trader"
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()

        # Resolve demo-user alias
        actual_user_id = body.user_id
        if body.user_id == "demo-user":
            user_resp = sb.table("users").select("id, name").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
                user_name = user_resp.data.get("name", "trader")
        else:
            user_resp = sb.table("users").select("name").eq("id", body.user_id).single().execute()
            if user_resp.data:
                user_name = user_resp.data.get("name", "trader")
    except Exception:
        actual_user_id = body.user_id

    try:
        result = await get_or_generate_daily_podcast(
            user_id=actual_user_id,
            tickers=body.tickers,
            voice=body.voice,
            user_name=user_name,
        )
        return PodcastResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Podcast generation failed: {str(e)}")


@router.get("/podcast/daily")
async def get_daily_podcast(
    user_id: str = Query(..., description="User ID"),
    date: str | None = Query(None, description="Date in YYYY-MM-DD format (defaults to today)"),
):
    """Get podcast metadata for a specific date (defaults to today).

    Returns script, tickers, event_count, duration — without audio data.
    Returns 404 if no podcast exists for that date.
    """
    from backend.app.services.podcast import load_podcast_from_supabase

    # Resolve demo-user alias
    actual_user_id = user_id
    try:
        if user_id == "demo-user":
            from backend.app.services.supabase_client import get_supabase
            sb = get_supabase()
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
    except Exception:
        pass

    cached = await load_podcast_from_supabase(actual_user_id, date)
    if not cached:
        raise HTTPException(status_code=404, detail="No podcast found for this date")

    return {
        "id": cached.get("id", ""),
        "script": cached.get("script", ""),
        "date": cached.get("podcast_date", ""),
        "event_count": cached.get("event_count", 0),
        "duration_estimate": cached.get("duration_estimate", ""),
        "tickers": cached.get("tickers", []),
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
        
        # Check what's there
        result = supabase.table("daily_podcasts")\
            .select("id, podcast_date, tickers, event_count, created_at, news_data")\
            .eq("user_id", user_id)\
            .eq("podcast_date", target_date)\
            .execute()
        
        if not result.data:
            return {"message": "No cached podcast found", "date": target_date}
        
        cached_info = result.data[0]
        news_data_preview = cached_info.get("news_data", "[]")[:200] if cached_info.get("news_data") else "None"
        
        # Delete it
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
    user_id: str = Query(..., description="User ID"),
    date: str | None = Query(None, description="Date in YYYY-MM-DD format (defaults to today)"),
):
    """Stream the podcast audio as a WAV file.

    Tries Supabase first, then falls back to in-memory cache
    (useful when Supabase save failed due to schema issues).
    """
    from backend.app.services.podcast import load_podcast_from_supabase, get_cached_audio

    # Resolve demo-user alias
    actual_user_id = user_id
    try:
        if user_id == "demo-user":
            from backend.app.services.supabase_client import get_supabase
            sb = get_supabase()
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]
    except Exception:
        pass

    # Strategy 1: Load from Supabase
    cached = await load_podcast_from_supabase(actual_user_id, date)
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
                pass  # Fall through to in-memory cache

    # Strategy 2: In-memory cache (fallback when Supabase save failed)
    mem_audio = get_cached_audio(actual_user_id, date)
    if mem_audio:
        return StreamingResponse(
            io.BytesIO(mem_audio),
            media_type="audio/wav",
            headers={"Content-Disposition": "inline; filename=podcast.wav"},
        )

    raise HTTPException(status_code=404, detail="No podcast found for this date")
