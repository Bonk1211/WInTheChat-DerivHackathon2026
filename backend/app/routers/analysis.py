"""Analysis endpoints - trigger LangGraph pipeline."""

import asyncio
from fastapi import APIRouter, BackgroundTasks, Query
from pydantic import BaseModel

from backend.app.services.langgraph_runner import run_analysis

router = APIRouter(tags=["analysis"])

# In-memory store for analysis results (demo purposes)
_analysis_results: dict[str, dict] = {}


class AnalysisResult(BaseModel):
    task_id: str
    status: str


@router.post("/analyze/trigger")
async def trigger_analysis(
    background_tasks: BackgroundTasks,
    ticker: str = Query(..., description="Stock ticker symbol"),
    user_id: str = Query("demo-user", description="User ID"),
    persona: str = Query("calm_analyst", description="Persona: calm_analyst, data_nerd, trading_coach, or all"),
):
    """Trigger a full analysis pipeline for a ticker. Runs in background."""
    import uuid
    task_id = str(uuid.uuid4())

    async def _run():
        result = await run_analysis(ticker, user_id, persona)
        _analysis_results[task_id] = result

    background_tasks.add_task(_run)

    return {"task_id": task_id, "status": "started", "ticker": ticker, "persona": persona}


@router.get("/analyze/result/{task_id}")
async def get_analysis_result(task_id: str):
    """Get the result of a completed analysis."""
    result = _analysis_results.get(task_id)
    if result:
        return result
    return {"task_id": task_id, "status": "pending"}
