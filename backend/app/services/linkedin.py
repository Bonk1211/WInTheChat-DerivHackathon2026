"""Direct LinkedIn API client – OAuth helpers, text posts, and image posts."""

import base64
import os
import httpx

LINKEDIN_CLIENT_ID = os.getenv("LINKEDIN_CLIENT_ID", "")
LINKEDIN_CLIENT_SECRET = os.getenv("LINKEDIN_CLIENT_SECRET", "")
LINKEDIN_REDIRECT_URI = os.getenv(
    "LINKEDIN_REDIRECT_URI", "http://localhost:8000/api/linkedin/callback"
)

LINKEDIN_API = "https://api.linkedin.com"
LINKEDIN_OAUTH = "https://www.linkedin.com/oauth/v2"
API_VERSION = "202601"

# In-memory token (initialised from env, updated after OAuth callback)
_access_token: str = os.getenv("LINKEDIN_ACCESS_TOKEN", "")


def has_token() -> bool:
    """Return True if an access token is available."""
    return bool(_access_token)


def set_access_token(token: str) -> None:
    """Store a new access token in memory (survives until server restart)."""
    global _access_token
    _access_token = token


class LinkedInError(Exception):
    """Raised when a LinkedIn API call fails."""


def _headers(token: str | None = None) -> dict:
    t = token or _access_token
    if not t:
        raise LinkedInError("No LinkedIn access token configured. Run the OAuth flow first.")
    return {
        "Authorization": f"Bearer {t}",
        "Content-Type": "application/json",
        "LinkedIn-Version": API_VERSION,
        "X-Restli-Protocol-Version": "2.0.0",
    }


# ── OAuth helpers ────────────────────────────────────────────────────────────

def get_auth_url(state: str = "winthechat") -> str:
    """Return the LinkedIn OAuth authorization URL."""
    if not LINKEDIN_CLIENT_ID:
        raise LinkedInError("LINKEDIN_CLIENT_ID is not set.")
    params = (
        f"response_type=code"
        f"&client_id={LINKEDIN_CLIENT_ID}"
        f"&redirect_uri={LINKEDIN_REDIRECT_URI}"
        f"&state={state}"
        f"&scope=openid%20profile%20w_member_social"
    )
    return f"{LINKEDIN_OAUTH}/authorization?{params}"


async def exchange_code(code: str) -> dict:
    """Exchange an OAuth authorization code for an access token."""
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"{LINKEDIN_OAUTH}/accessToken",
            data={
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": LINKEDIN_REDIRECT_URI,
                "client_id": LINKEDIN_CLIENT_ID,
                "client_secret": LINKEDIN_CLIENT_SECRET,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        if resp.status_code != 200:
            raise LinkedInError(f"Token exchange failed ({resp.status_code}): {resp.text}")
        return resp.json()


# ── Profile ──────────────────────────────────────────────────────────────────

async def get_person_urn(token: str | None = None) -> str:
    """Get the authenticated user's person URN (urn:li:person:xxx)."""
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(
            f"{LINKEDIN_API}/v2/userinfo",
            headers=_headers(token),
        )
        if resp.status_code != 200:
            raise LinkedInError(f"Failed to get profile ({resp.status_code}): {resp.text}")
        sub = resp.json().get("sub")
        if not sub:
            raise LinkedInError("Could not resolve LinkedIn person URN.")
        return f"urn:li:person:{sub}"


# ── Posting ──────────────────────────────────────────────────────────────────

async def share_text_post(text: str, token: str | None = None) -> dict:
    """Create a text-only post on LinkedIn."""
    author = await get_person_urn(token)
    payload = {
        "author": author,
        "commentary": text,
        "visibility": "PUBLIC",
        "distribution": {"feedDistribution": "MAIN_FEED"},
        "lifecycleState": "PUBLISHED",
    }
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"{LINKEDIN_API}/rest/posts",
            json=payload,
            headers=_headers(token),
        )
        # LinkedIn returns 201 on success with empty body
        if resp.status_code not in (200, 201):
            raise LinkedInError(f"Post failed ({resp.status_code}): {resp.text}")
        return {"status": "posted"}


async def share_image_post(
    text: str, image_url: str, token: str | None = None
) -> dict:
    """Download an image from a URL, upload it to LinkedIn, and create a post."""
    author = await get_person_urn(token)
    hdrs = _headers(token)

    # 1. Resolve image bytes (base64 data URI or HTTP URL)
    if image_url.startswith("data:"):
        # data:image/png;base64,iVBOR...
        try:
            _, encoded = image_url.split(",", 1)
            image_bytes = base64.b64decode(encoded)
        except Exception:
            raise LinkedInError("Invalid base64 image data.")
    else:
        async with httpx.AsyncClient(timeout=30) as dl:
            img_resp = await dl.get(image_url)
            if img_resp.status_code != 200:
                raise LinkedInError(f"Could not download image from {image_url}")
            image_bytes = img_resp.content

    async with httpx.AsyncClient(timeout=60) as client:

        # 2. Initialize upload
        init_resp = await client.post(
            f"{LINKEDIN_API}/rest/images?action=initializeUpload",
            json={"initializeUploadRequest": {"owner": author}},
            headers=hdrs,
        )
        if init_resp.status_code not in (200, 201):
            raise LinkedInError(
                f"Image upload init failed ({init_resp.status_code}): {init_resp.text}"
            )
        init_data = init_resp.json().get("value", {})
        upload_url = init_data.get("uploadUrl")
        image_urn = init_data.get("image")
        if not upload_url or not image_urn:
            raise LinkedInError("LinkedIn did not return an upload URL or image URN.")

        # 3. Upload binary
        upload_resp = await client.put(
            upload_url,
            content=image_bytes,
            headers={
                "Authorization": hdrs["Authorization"],
                "Content-Type": "application/octet-stream",
            },
        )
        if upload_resp.status_code not in (200, 201):
            raise LinkedInError(
                f"Image upload failed ({upload_resp.status_code}): {upload_resp.text}"
            )

        # 4. Create post with image
        payload = {
            "author": author,
            "commentary": text,
            "visibility": "PUBLIC",
            "distribution": {"feedDistribution": "MAIN_FEED"},
            "lifecycleState": "PUBLISHED",
            "content": {"media": {"id": image_urn}},
        }
        post_resp = await client.post(
            f"{LINKEDIN_API}/rest/posts",
            json=payload,
            headers=hdrs,
        )
        if post_resp.status_code not in (200, 201):
            raise LinkedInError(
                f"Post with image failed ({post_resp.status_code}): {post_resp.text}"
            )
        return {"status": "posted_with_image"}
