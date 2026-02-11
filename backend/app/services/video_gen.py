import asyncio
import base64
import os
import time
import tempfile

from google import genai
from google.genai import types


def get_video_client() -> genai.Client:
    """Return a google-genai Client configured with the Gemini API key."""
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY environment variable is not set")
    return genai.Client(api_key=api_key)


# --- PROMPT ENGINEERING LOGIC ---
def build_video_prompt(
    ticker: str,
    content: str,
    platform: str,
    style: str = "Modern Flat Vector",
    manual_prompt: str | None = None,
) -> str:
    """
    Constructs a prompt for Veo 3 video generation.
    Reuses the same style taxonomy as image generation.
    """

    styles = {
        "Modern Flat Vector": (
            "Clean, minimalist flat vector animation, vibrant corporate colors, "
            "simple geometric shapes morphing smoothly, white background, "
            "motion graphics aesthetic."
        ),
        "3D Isometric Glass": (
            "3D isometric render with smooth camera movement, frosted glass elements, "
            "soft global illumination, pastel gradients, futuristic tech aesthetic, "
            "cinematic camera pan."
        ),
        "Editorial Collage": (
            "Mixed media digital collage animation, gritty textures combined with "
            "clean typography reveal effects, financial newspaper aesthetic, "
            "halftone pattern transitions."
        ),
        "Abstract Data Flow": (
            "Abstract visualization of flowing data streams, glowing neon lines "
            "moving against deep blue background, cybernetic financial network, "
            "cinematic lighting with subtle camera drift."
        ),
    }

    style_description = styles.get(style, styles["Modern Flat Vector"])
    subject_focus = f"financial growth, stock market movement, and the concept of {ticker}"

    if manual_prompt:
        prompt = f"""
        Create a short, high-quality video based on this specific instruction:
        
        "{manual_prompt}"
        
        VISUAL STYLE: {style_description}
        
        CONTEXT: Social media video about {ticker}. ({content[:100]}...)
        
        REQUIREMENTS:
        - Smooth, professional motion
        - No text overlays in the video
        - Cinematic quality, suitable for social media
        """
    else:
        prompt = f"""
        Create a short, high-quality editorial video for a social media post about {ticker}.
        
        SUBJECT: {subject_focus}. The video should visually represent: "{content[:150]}..."
        
        VISUAL STYLE: {style_description}
        
        MOTION: Smooth camera movement, professional transitions, dynamic but not jarring.
        
        REQUIREMENTS:
        - No text overlays in the video
        - No blurry faces
        - Premium quality, like a Bloomberg or CNBC motion graphic
        - Suitable for social media embedding
        """

    return prompt


# --- GENERATION LOGIC ---
async def generate_video(
    ticker: str,
    content: str,
    platform: str = "x",
    style: str = "Modern Flat Vector",
    manual_prompt: str | None = None,
) -> str:
    """
    Generates a video using Gemini Veo 3 and returns a Base64 Data URL.
    This is a long-running operation that polls until complete.
    """
    client = get_video_client()

    prompt = build_video_prompt(ticker, content, platform, style, manual_prompt)

    # Start the video generation operation
    operation = client.models.generate_videos(
        model="veo-3.1-generate-preview",
        prompt=prompt,
    )

    # Poll until done (typically 1-3 minutes)
    max_polls = 60  # 60 * 10s = 10 minutes max
    for _ in range(max_polls):
        if operation.done:
            break
        await asyncio.sleep(10)
        operation = client.operations.get(operation)

    if not operation.done:
        raise RuntimeError("Video generation timed out after 10 minutes.")

    if not operation.response or not operation.response.generated_videos:
        raise RuntimeError(f"No video generated. Operation: {operation}")

    # Download the generated video to a temp file
    generated_video = operation.response.generated_videos[0]
    client.files.download(file=generated_video.video)

    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
        tmp_path = tmp.name
        generated_video.video.save(tmp_path)

    # Read and base64 encode
    try:
        with open(tmp_path, "rb") as f:
            video_bytes = f.read()
        b64 = base64.b64encode(video_bytes).decode("utf-8")
        return f"data:video/mp4;base64,{b64}"
    finally:
        os.unlink(tmp_path)
