import base64
import os

from google import genai
from google.genai import types


def get_image_client() -> genai.Client:
    """Return a google-genai Client configured with the Gemini API key."""
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY environment variable is not set")
    return genai.Client(api_key=api_key)


def build_image_prompt(ticker: str, content: str, platform: str) -> str:
    """Build a prompt for generating an editorial financial illustration."""
    return (
        f"Create a professional, editorial-style illustration for a {platform} post "
        f"about {ticker} stock. The post content is: \"{content}\". "
        "Style: clean, modern financial media graphic with bold typography and "
        "abstract data visualization elements. No text overlays. "
        "Aspect ratio 16:9, vibrant but professional color palette."
    )


async def generate_image(ticker: str, content: str, platform: str = "x") -> str:
    """Generate an image using Imagen 3 and return a base64 data URL."""
    client = get_image_client()
    prompt = build_image_prompt(ticker, content, platform)

    # Use the dedicated generate_images method for Imagen 3
    # Note: Using the synchronous method here as it's straightforward, 
    # but the SDK also supports aio if needed.
    response = client.models.generate_images(
        model="imagen-4.0-generate-001",
        prompt=prompt,
    )

    # Extract image generated data from Imagen 3 response
    if not response.generated_images:
        raise RuntimeError("No image was returned by the model")
        
    image_part = response.generated_images[0]
    image_bytes = image_part.image.image_bytes
    
    b64 = base64.b64encode(image_bytes).decode("utf-8")
    return f"data:image/png;base64,{b64}"
