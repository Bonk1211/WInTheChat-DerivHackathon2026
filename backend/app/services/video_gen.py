import asyncio
import base64
import os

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


def build_presenter_prompt(
    ticker: str,
    content: str,
    extra_instructions: str | None = None,
) -> str:
    """Build a News Presenter prompt for image-to-video generation with Veo 3."""
    content_summary = content[:200].rstrip()

    prompt = f"""Transform the provided reference image into a talking video. \
Do NOT change anything about the image — keep the exact same person, face, background, \
environment, clothing, lighting, colors, and composition. The ONLY change is to animate \
the person so they appear to be naturally speaking.

STRICT PRESERVATION RULES:
- Keep the EXACT face, identity, and appearance from the reference image — no alterations
- Keep the EXACT background, environment, and setting from the reference image — do not replace or modify it
- Keep the EXACT clothing, accessories, lighting, and color grading
- Do NOT add, remove, or change any element of the original image
- The output should look like the original image came to life

ANIMATION:
- The person is speaking naturally about {ticker}, delivering: "{content_summary}"
- Subtle, realistic lip movements synced to natural speech
- Minor natural head movements and facial expressions while talking
- Gentle eye blinks and micro-expressions for realism

MOTION CONSTRAINTS:
- Keep camera angle and framing identical to the reference image
- No camera movement, zoom, or pan — static shot matching the original
- Only the person's face and upper body should have subtle motion
- Background remains completely static

REQUIREMENTS:
- 8-10 second duration
- No text overlays burned into the video
- The video must be instantly recognizable as the same image, now animated"""

    if extra_instructions:
        prompt += f"\n\nADDITIONAL INSTRUCTIONS: {extra_instructions}"

    return prompt


def decode_avatar_image(avatar_b64: str) -> types.Image:
    """Decode a base64 data URL to a google-genai Image for video generation."""
    # Extract mime type from data URL prefix (e.g. "data:image/png;base64,...")
    mime_type = "image/png"
    if avatar_b64.startswith("data:"):
        header = avatar_b64.split(",", 1)[0]
        if ":" in header and ";" in header:
            mime_type = header.split(":")[1].split(";")[0]

    # Strip data URL prefix
    if "," in avatar_b64:
        avatar_b64 = avatar_b64.split(",", 1)[1]

    image_bytes = base64.b64decode(avatar_b64)
    return types.Image(image_bytes=image_bytes, mime_type=mime_type)


# --- GENERATION LOGIC ---
async def generate_video(
    ticker: str,
    content: str,
    platform: str = "x",
    style: str = "Modern Flat Vector",
    manual_prompt: str | None = None,
    avatar_image: str | None = None,
) -> str:
    """
    Generates a video using Gemini Veo 3 and returns a Base64 Data URL.
    This is a long-running operation that polls until complete.

    When avatar_image is provided, uses the News Presenter mode with
    image-to-video generation.
    """
    client = get_video_client()

    if avatar_image:
        # News Presenter mode: image-to-video with reference face
        prompt = build_presenter_prompt(ticker, content, manual_prompt)
        ref_image = decode_avatar_image(avatar_image)

        operation = client.models.generate_videos(
            model="veo-3.1-generate-preview",
            prompt=prompt,
            image=ref_image,
        )
    else:
        # Standard text-to-video mode
        prompt = build_video_prompt(ticker, content, platform, style, manual_prompt)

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

    # Download the generated video and base64 encode
    generated_video = operation.response.generated_videos[0]
    video_bytes = client.files.download(file=generated_video.video)
    b64 = base64.b64encode(video_bytes).decode("utf-8")
    return f"data:video/mp4;base64,{b64}"
