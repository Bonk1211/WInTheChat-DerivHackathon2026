"""Content draft management endpoints for the social media manager."""

from fastapi import APIRouter, Query
from pydantic import BaseModel
from typing import Optional

router = APIRouter(tags=["content"])

# In-memory content store (fallback)
_drafts: list[dict] = []


class DraftUpdate(BaseModel):
    status: Optional[str] = None  # "approved" or "declined"
    reprompt: Optional[str] = None
    persona: Optional[str] = None


@router.get("/content/drafts")
async def list_drafts(status: Optional[str] = Query(None)):
    """List content drafts, optionally filtered by status."""
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()
        query = sb.table("content_drafts").select("*").order("created_at", desc=True)
        if status:
            query = query.eq("status", status)
        resp = query.limit(50).execute()
        return {"drafts": resp.data or []}
    except Exception:
        if status:
            filtered = [d for d in _drafts if d.get("status") == status]
        else:
            filtered = _drafts
        return {"drafts": filtered}


@router.patch("/content/drafts/{draft_id}")
async def update_draft(draft_id: str, update: DraftUpdate):
    """Approve, decline, or reprompt a content draft."""

    # Handle reprompt: regenerate content with new instructions
    if update.reprompt:
        try:
            from backend.app.services.llm import get_llm_client, MODEL
            from langgraph_agent.graph.prompts.personas import PERSONA_PROMPTS

            # Get current draft
            from backend.app.services.supabase_client import get_supabase
            sb = get_supabase()
            current = sb.table("content_drafts").select("*").eq("id", draft_id).single().execute()
            draft = current.data

            persona = update.persona or draft.get("persona", "buffett")
            persona_config = PERSONA_PROMPTS.get(persona, PERSONA_PROMPTS["buffett"])

            client = get_llm_client()
            response = await client.chat.completions.create(
                model=MODEL,
                messages=[
                    {"role": "system", "content": persona_config["system"]},
                    {
                        "role": "user",
                        "content": (
                            f"Rewrite the following social media post about {draft.get('ticker', '')}.\n\n"
                            f"Original post:\n{draft.get('content', '')}\n\n"
                            f"Manager's instructions: {update.reprompt}\n\n"
                            f"Platform: {draft.get('platform', 'x')}\n"
                            f"{'Max 280 characters for X/Twitter.' if draft.get('platform') == 'x' else 'Write 2-3 professional paragraphs for LinkedIn.'}"
                        ),
                    },
                ],
                max_tokens=400,
                temperature=0.7,
            )
            new_content = response.choices[0].message.content or draft.get("content", "")

            # Update in Supabase
            resp = (
                sb.table("content_drafts")
                .update({"content": new_content, "persona": persona, "status": "pending"})
                .eq("id", draft_id)
                .execute()
            )
            return {"draft": resp.data[0] if resp.data else {"id": draft_id, "content": new_content}}
        except Exception as e:
            # Fallback: try in-memory
            for d in _drafts:
                if d.get("id") == draft_id:
                    d["content"] = f"[Reprompted: {update.reprompt}] {d.get('content', '')}"
                    return {"draft": d}
            return {"error": str(e)}

    # Handle status update (approve/decline)
    if update.status:
        try:
            from backend.app.services.supabase_client import get_supabase
            sb = get_supabase()
            data_update: dict = {"status": update.status}
            if update.persona:
                data_update["persona"] = update.persona
            resp = sb.table("content_drafts").update(data_update).eq("id", draft_id).execute()
            return {"draft": resp.data[0] if resp.data else {"id": draft_id, "status": update.status}}
        except Exception:
            for d in _drafts:
                if d.get("id") == draft_id:
                    d["status"] = update.status
                    return {"draft": d}

    return {"draft": {"id": draft_id}}
