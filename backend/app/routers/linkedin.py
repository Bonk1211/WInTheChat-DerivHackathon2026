from fastapi import APIRouter, HTTPException
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from backend.app.services.linkedin import (
    get_auth_url,
    exchange_code,
    share_text_post,
    share_image_post,
    has_token,
    set_access_token,
    LinkedInError,
)

router = APIRouter(tags=["linkedin"])


# ── Status ───────────────────────────────────────────────────────────────────


@router.get("/linkedin/status")
async def linkedin_status():
    """Check whether a LinkedIn access token is available."""
    return {"connected": has_token()}


@router.get("/linkedin/auth-url")
async def linkedin_auth_url():
    """Return the LinkedIn OAuth authorization URL as JSON."""
    try:
        url = get_auth_url()
        return {"url": url}
    except LinkedInError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── OAuth routes (one-time setup) ───────────────────────────────────────────


@router.get("/linkedin/auth")
async def linkedin_auth():
    """Redirect the user to LinkedIn's OAuth consent screen."""
    try:
        url = get_auth_url()
        return RedirectResponse(url)
    except LinkedInError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/linkedin/callback")
async def linkedin_callback(code: str | None = None, error: str | None = None):
    """Handle LinkedIn OAuth callback — store token and redirect to frontend."""
    frontend_url = "/portal/manager"

    if error:
        return RedirectResponse(f"{frontend_url}?linkedin=error&message={error}")
    if not code:
        return RedirectResponse(f"{frontend_url}?linkedin=error&message=missing_code")

    try:
        token_data = await exchange_code(code)
    except LinkedInError as e:
        return RedirectResponse(f"{frontend_url}?linkedin=error&message={str(e)}")

    access_token = token_data.get("access_token", "")
    if access_token:
        set_access_token(access_token)

    return RedirectResponse(f"{frontend_url}?linkedin=connected")


# ── Posting route ────────────────────────────────────────────────────────────


class LinkedInPostRequest(BaseModel):
    content: str
    image_url: str | None = None


class LinkedInPostResponse(BaseModel):
    success: bool
    message: str


@router.post("/linkedin/post", response_model=LinkedInPostResponse)
async def post_to_linkedin(req: LinkedInPostRequest):
    try:
        if req.image_url:
            await share_image_post(req.content, req.image_url)
            return LinkedInPostResponse(success=True, message="Posted to LinkedIn with image")
        else:
            await share_text_post(req.content)
            return LinkedInPostResponse(success=True, message="Posted to LinkedIn successfully")
    except LinkedInError as e:
        msg = str(e)
        if "access token" in msg.lower():
            raise HTTPException(status_code=401, detail=msg)
        return LinkedInPostResponse(success=False, message=msg)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
