from fastapi import APIRouter, HTTPException
from fastapi.responses import RedirectResponse, HTMLResponse
from pydantic import BaseModel

from backend.app.services.linkedin import (
    get_auth_url,
    exchange_code,
    share_text_post,
    share_image_post,
    LinkedInError,
)

router = APIRouter(tags=["linkedin"])


# ── OAuth routes (one-time setup) ───────────────────────────────────────────


@router.get("/linkedin/auth")
async def linkedin_auth():
    """Redirect the user to LinkedIn's OAuth consent screen."""
    try:
        url = get_auth_url()
        return RedirectResponse(url)
    except LinkedInError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/linkedin/callback", response_class=HTMLResponse)
async def linkedin_callback(code: str | None = None, error: str | None = None):
    """Handle LinkedIn OAuth callback — display the access token for the user to copy."""
    if error:
        return HTMLResponse(f"<h2>LinkedIn OAuth Error</h2><p>{error}</p>", status_code=400)
    if not code:
        return HTMLResponse("<h2>Missing authorization code</h2>", status_code=400)

    try:
        token_data = await exchange_code(code)
    except LinkedInError as e:
        raise HTTPException(status_code=502, detail=str(e))

    access_token = token_data.get("access_token", "")
    expires_in = token_data.get("expires_in", "unknown")

    return HTMLResponse(f"""
    <html><body style="font-family:sans-serif;max-width:600px;margin:2rem auto;padding:1rem;">
    <h2>LinkedIn Connected!</h2>
    <p>Copy the token below and add it to your <code>.env</code> file:</p>
    <pre style="background:#f0f0f0;padding:1rem;word-break:break-all;border-radius:8px;">LINKEDIN_ACCESS_TOKEN={access_token}</pre>
    <p style="color:#666;">Expires in {expires_in} seconds (~60 days). Then restart your backend.</p>
    </body></html>
    """)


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
