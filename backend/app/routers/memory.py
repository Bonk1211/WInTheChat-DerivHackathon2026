"""Memory management API endpoints — view, search, and manage Mem0 memories."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from backend.app.services.memory import (
    get_all_memories,
    search_memory,
    delete_memory,
    delete_all_memories,
)

router = APIRouter(tags=["memory"])


class MemorySearchRequest(BaseModel):
    user_id: str
    query: str
    limit: int = 5


@router.get("/memory/{user_id}")
async def list_memories(user_id: str):
    """Get all stored memories for a user."""
    try:
        memories = await get_all_memories(user_id)
        return {"user_id": user_id, "count": len(memories), "memories": memories}
    except ValueError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch memories: {str(e)}")


@router.post("/memory/search")
async def search_memories(req: MemorySearchRequest):
    """Search memories by natural language query for a user."""
    try:
        memories = await search_memory(
            query=req.query,
            user_id=req.user_id,
            limit=req.limit,
        )
        return {"user_id": req.user_id, "query": req.query, "count": len(memories), "memories": memories}
    except ValueError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Memory search failed: {str(e)}")


@router.delete("/memory/{memory_id}")
async def remove_memory(memory_id: str):
    """Delete a specific memory by its ID."""
    try:
        result = await delete_memory(memory_id)
        return {"deleted": memory_id, "result": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete memory: {str(e)}")


@router.delete("/memory/user/{user_id}")
async def remove_all_memories(user_id: str):
    """Delete all memories for a user (reset)."""
    try:
        result = await delete_all_memories(user_id)
        return {"user_id": user_id, "result": result, "message": "All memories deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete memories: {str(e)}")
