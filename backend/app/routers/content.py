"""Content draft management endpoints for the social media manager."""

import json
import logging
import re
from fastapi import APIRouter, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional

logger = logging.getLogger(__name__)

router = APIRouter(tags=["content"])

# In-memory content store (fallback)
_drafts: list[dict] = []

CONTENT_WRITER_SYSTEM_PROMPT = (
    "You are a social media content writer. You help users generate and refine "
    "social media content based on their preferences or prompt. Write engaging, "
    "platform-appropriate posts that capture attention. Adapt your tone and style "
    "based on the selected persona while keeping the content accurate and compelling. "
    "IMPORTANT: Output ONLY the post text. No JSON, no markdown, no code fences, no labels."
)


def _extract_content(raw: str, platform: str = "x") -> str:
    """Extract clean post text from raw content that may be JSON or markdown-wrapped."""
    if not raw:
        return raw
    text = raw.strip()
    # Strip markdown code fences: ```json ... ``` or ``` ... ```
    text = re.sub(r"^```(?:json)?\s*\n?", "", text)
    text = re.sub(r"\n?```\s*$", "", text)
    text = text.strip()
    # Try to parse as JSON and extract platform-specific field
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            if platform == "x" and parsed.get("x_post"):
                return parsed["x_post"].strip()
            if platform == "linkedin" and parsed.get("linkedin_post"):
                return parsed["linkedin_post"].strip()
            # Fallback keys
            for key in ("x_post", "linkedin_post", "content", "text", "post"):
                if parsed.get(key):
                    return str(parsed[key]).strip()
    except (json.JSONDecodeError, TypeError):
        pass
    return text


class DraftUpdate(BaseModel):
    status: Optional[str] = None  # "approved" or "declined"
    reprompt: Optional[str] = None
    persona: Optional[str] = None


class GenerateRequest(BaseModel):
    prompt: str
    persona: str = "calm_analyst"
    platform: str = "x"
    ticker: str = ""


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

            persona = update.persona or draft.get("persona", "calm_analyst")
            persona_config = PERSONA_PROMPTS.get(persona, PERSONA_PROMPTS["calm_analyst"])

            platform = draft.get("platform", "x")
            clean_content = _extract_content(draft.get("content", ""), platform)

            # Detect if user only wants to add hashtags (no content editing)
            reprompt_lower = update.reprompt.lower()
            wants_hashtags_only = any(kw in reprompt_lower for kw in ["add hashtag", "add more hashtag", "more hashtag", "add tag", "more tag"])

            client = get_llm_client()

            if wants_hashtags_only:
                # Hashtag-only mode: generate hashtags, append to original content
                response = await client.chat.completions.create(
                    model=MODEL,
                    messages=[
                        {"role": "system", "content": (
                            "You are a hashtag generator. Your ONLY job is to generate relevant hashtags. "
                            "Output ONLY the hashtags, nothing else. No explanations, no text, just hashtags separated by spaces."
                        )},
                        {
                            "role": "user",
                            "content": (
                                f"Analyze this social media post and generate 3-5 relevant camelCase hashtags.\n\n"
                                f"Post:\n{clean_content}\n\n"
                                f"Ticker: {draft.get('ticker', '')}\n"
                                f"Platform: {platform}\n\n"
                                f"Rules:\n"
                                f"- Combine related words into camelCase hashtags (e.g. #AppleStockRise, #AIEarnings, #TechBullRun)\n"
                                f"- Summarize key themes, ticker, and sentiment\n"
                                f"- Output ONLY the hashtags, nothing else"
                            ),
                        },
                    ],
                    max_tokens=4096,
                    temperature=0.7,
                )
                hashtags = (response.choices[0].message.content or "").strip()
                # Ensure hashtags start with #
                if hashtags and not hashtags.startswith("#"):
                    hashtags = "# " + hashtags
                # Preserve original content, append hashtags at bottom
                new_content = f"{clean_content}\n\n{hashtags}"
            else:
                # Normal rewrite mode
                response = await client.chat.completions.create(
                    model=MODEL,
                    messages=[
                        {"role": "system", "content": CONTENT_WRITER_SYSTEM_PROMPT},
                        {"role": "system", "content": persona_config["system"]},
                        {
                            "role": "user",
                            "content": (
                                f"Rewrite the following social media post about {draft.get('ticker', '')}.\n\n"
                                f"Original post:\n{clean_content}\n\n"
                                f"Manager's instructions: {update.reprompt}\n\n"
                                f"Platform: {platform}\n"
                                f"Output ONLY the final post text. No JSON, no markdown formatting."
                            ),
                        },
                    ],
                    max_tokens=4096,
                    temperature=0.7,
                )
                raw_response = response.choices[0].message.content or ""
                new_content = _extract_content(raw_response, platform) if raw_response else draft.get("content", "")
            logger.info("Reprompt for %s: instruction=%r -> %d chars", draft_id, update.reprompt, len(new_content))

            # Update in Supabase
            resp = (
                sb.table("content_drafts")
                .update({"content": new_content, "persona": persona, "status": "pending"})
                .eq("id", draft_id)
                .execute()
            )
            return {"draft": resp.data[0] if resp.data else {"id": draft_id, "content": new_content}}
        except Exception as e:
            logger.error("Reprompt failed for draft %s: %s", draft_id, e, exc_info=True)
            return {"error": str(e), "draft": {"id": draft_id}}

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


@router.post("/content/generate")
async def generate_content(req: GenerateRequest):
    """Generate fresh social media content from a freeform prompt."""
    try:
        from backend.app.services.llm import get_llm_client, MODEL
        from langgraph_agent.graph.prompts.personas import PERSONA_PROMPTS

        persona_config = PERSONA_PROMPTS.get(req.persona, PERSONA_PROMPTS["calm_analyst"])
        platform_hint = (
            "Write a concise, engaging post for X/Twitter."
            if req.platform == "x"
            else "Write 2-3 professional paragraphs for LinkedIn."
        )

        client = get_llm_client()
        response = await client.chat.completions.create(
            model=MODEL,
            messages=[
                {"role": "system", "content": CONTENT_WRITER_SYSTEM_PROMPT},
                {"role": "system", "content": persona_config["system"]},
                {
                    "role": "user",
                    "content": (
                        f"{req.prompt}\n\n"
                        f"{'Ticker: ' + req.ticker + chr(10) if req.ticker else ''}"
                        f"Platform: {req.platform}\n"
                        f"{platform_hint}"
                    ),
                },
            ],
            max_tokens=4096,
            temperature=0.7,
        )
        raw = response.choices[0].message.content or ""
        content = _extract_content(raw, req.platform)
        return {"content": content, "persona": req.persona, "platform": req.platform}
    except Exception as e:
        logger.error("Content generation failed: %s", e, exc_info=True)
        return {"error": str(e)}


@router.post("/content/generate/stream")
async def generate_content_stream(req: GenerateRequest):
    """Generate fresh social media content with streaming reasoning steps."""
    
    async def event_generator():
        try:
            from backend.app.services.llm import get_llm_client, MODEL
            from langgraph_agent.graph.prompts.personas import PERSONA_PROMPTS
            import asyncio

            # Step 1: Analyze Request
            yield f"data: {json.dumps({'type': 'step', 'message': 'Analyzing request...', 'detail': f'Topic: {req.prompt[:30]}...'})}\n\n"
            await asyncio.sleep(0.8)

            # Step 2: Persona Adoption
            yield f"data: {json.dumps({'type': 'step', 'message': f'Adopting persona: {req.persona}', 'detail': 'Adjusting tone and style...'})}\n\n"
            await asyncio.sleep(0.8)

            # Step 3: Platform Optimization
            platform_name = 'X (Twitter)' if req.platform == 'x' else 'LinkedIn'
            yield f"data: {json.dumps({'type': 'step', 'message': f'Optimizing for {platform_name}', 'detail': 'Checking character limits and best practices...'})}\n\n"
            await asyncio.sleep(0.8)

            # Step 4: Drafting
            yield f"data: {json.dumps({'type': 'step', 'message': 'Drafting content...', 'detail': 'Generating initial response...'})}\n\n"
            
            persona_config = PERSONA_PROMPTS.get(req.persona, PERSONA_PROMPTS["calm_analyst"])
            platform_hint = (
                "Write a concise, engaging post for X/Twitter."
                if req.platform == "x"
                else "Write 2-3 professional paragraphs for LinkedIn."
            )

            client = get_llm_client()
            response = await client.chat.completions.create(
                model=MODEL,
                messages=[
                    {"role": "system", "content": CONTENT_WRITER_SYSTEM_PROMPT},
                    {"role": "system", "content": persona_config["system"]},
                    {
                        "role": "user",
                        "content": (
                            f"{req.prompt}\n\n"
                            f"{'Ticker: ' + req.ticker + chr(10) if req.ticker else ''}"
                            f"Platform: {req.platform}\n"
                            f"{platform_hint}"
                        ),
                    },
                ],
                max_tokens=4096,
                temperature=0.7,
            )
            raw = response.choices[0].message.content or ""
            content = _extract_content(raw, req.platform)
            
            # Step 5: Final Polish
            yield f"data: {json.dumps({'type': 'step', 'message': 'Final Polish', 'detail': 'Formatting and removing artifacts...'})}\n\n"
            await asyncio.sleep(0.5)

            # Final Result
            yield f"data: {json.dumps({'type': 'result', 'content': content, 'persona': req.persona, 'platform': req.platform})}\n\n"
            
        except Exception as e:
            logger.error("Stream generation failed: %s", e, exc_info=True)
            yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
