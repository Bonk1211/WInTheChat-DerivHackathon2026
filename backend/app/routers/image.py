from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.app.services.image_gen import generate_image

router = APIRouter()


class ImageRequest(BaseModel):
    ticker: str
    content: str
    platform: str = "x"
    style: str = "Modern Flat Vector"
    manual_prompt: str | None = None


class ImageResponse(BaseModel):
    image_url: str


@router.post("/generate-image", response_model=ImageResponse)
async def generate_image_endpoint(req: ImageRequest):
    try:
        image_url = await generate_image(
            ticker=req.ticker,
            content=req.content,
            platform=req.platform,
            style=req.style,
            manual_prompt=req.manual_prompt,
        )
        return ImageResponse(image_url=image_url)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
