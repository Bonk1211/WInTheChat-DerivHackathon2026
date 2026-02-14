import asyncio
import uuid
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.app.services.video_gen import generate_video

router = APIRouter()

# In-memory job store (fine for single-process dev server)
_video_jobs: dict[str, dict] = {}


class VideoRequest(BaseModel):
    ticker: str
    content: str
    platform: str = "x"
    style: str = "Modern Flat Vector"
    manual_prompt: str | None = None
    avatar_image: str | None = None


class StartVideoResponse(BaseModel):
    job_id: str


class VideoStatusResponse(BaseModel):
    status: str  # "pending" | "done" | "error"
    video_url: str | None = None
    error: str | None = None


async def _run_video_job(job_id: str, req: VideoRequest):
    """Background coroutine that generates a video and stores the result."""
    try:
        video_url = await generate_video(
            ticker=req.ticker,
            content=req.content,
            platform=req.platform,
            style=req.style,
            manual_prompt=req.manual_prompt,
            avatar_image=req.avatar_image,
        )
        _video_jobs[job_id] = {"status": "done", "video_url": video_url, "error": None}
    except Exception as e:
        _video_jobs[job_id] = {"status": "error", "video_url": None, "error": str(e)}


@router.post("/start-video", response_model=StartVideoResponse)
async def start_video_endpoint(req: VideoRequest):
    """Start video generation and return immediately with a job ID."""
    job_id = str(uuid.uuid4())
    _video_jobs[job_id] = {"status": "pending", "video_url": None, "error": None}
    asyncio.create_task(_run_video_job(job_id, req))
    return StartVideoResponse(job_id=job_id)


@router.get("/video-status/{job_id}", response_model=VideoStatusResponse)
async def video_status_endpoint(job_id: str):
    """Poll for video generation status."""
    job = _video_jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return VideoStatusResponse(**job)
