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


# --- PROMPT ENGINEERING LOGIC ---
def build_image_prompt(ticker: str, content: str, platform: str, style: str = "Modern Flat Vector", manual_prompt: str | None = None) -> str:
    """
    Constructs a high-fidelity prompt for financial editorial illustrations.
    Uses 'Style Injection' to prevent generic stock-photo looks.
    """
    
    # 1. Define distinct visual styles
    styles = {
        "Modern Flat Vector": "Clean, minimalist flat vector art, vibrant corporate colors, simple geometric shapes, white background, trending on Behance.",
        "3D Isometric Glass": "3D isometric render, frosted glass elements, soft global illumination, pastel gradients, futuristic tech aesthetic, Unreal Engine 5 render.",
        "Editorial Collage": "Mixed media digital collage, gritty textures combined with clean typography elements, financial newspaper aesthetic, halftone patterns.",
        "Abstract Data Flow": "Abstract visualization of data streams, glowing neon lines against deep blue background, cybernetic financial network, cinematic lighting."
    }
    
    # Get selected style description, default to Modern Flat Vector if not found
    style_description = styles.get(style, styles["Modern Flat Vector"])
    
    # 2. Extract key themes
    subject_focus = f"financial growth, stock market movement, and the concept of {ticker}"

    # 3. Construct the Master Prompt
    if manual_prompt:
        # SIMPLIFIED PROMPT FOR MANUAL OVERRIDE
        # When user gives specific instruction, we prioritize it over the auto-generated subject focusing.
        prompt = f"""
        Create a high-quality editorial illustration based on this specific instruction:
        
        "{manual_prompt}"
        
        STYLE: {style_description}
        
        CONTEXT: Social media post about {ticker}. ({content[:100]}...)
        
        LIGHTING: Soft studio lighting, volumetric fog, high contrast, professional color grading.
        """
    else:
        # AUTO-GENERATED PROMPT
        # Structure: [Subject] + [Style] + [Composition] + [Lighting] + [Technical Params]
        prompt = f"""
        Create a high-quality editorial illustration for a social media post about {ticker}.
        
        SUBJECT: {subject_focus}. The image should visually represent: "{content[:150]}..."
        
        STYLE: {style_description}
        
        COMPOSITION: Professional composition, rule of thirds, leaving some negative space for potential text overlay.
        
        LIGHTING: Soft studio lighting, volumetric fog, high contrast, professional color grading.
        
        CONSTRAINTS: 
        - NO text inside the image.
        - NO blurry faces.
        - NO generic handshake stock photos.
        - Make it look like a premium Bloomberg or New York Times illustration.
        """
    
    return prompt


# --- GENERATION LOGIC ---
async def generate_image(ticker: str, content: str, platform: str = "x", style: str = "Modern Flat Vector", manual_prompt: str | None = None) -> str:
    """
    Generates an image using Gemini 2.5 Flash Image model and returns a Base64 Data URL.
    """
    client = get_image_client()
    
    # 1. Engineer the prompt
    prompt = build_image_prompt(ticker, content, platform, style, manual_prompt)
    
    # 2. Call Google GenAI API
    # Gemini 2.5 Pro Image requires TEXT+IMAGE modalities (image-only not supported)
    response = client.models.generate_content(
        model="gemini-3-pro-image-preview",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_modalities=["TEXT", "IMAGE"],
        ),
    )

    # 3. Extract Image Bytes
    if not response.candidates:
        raise RuntimeError(f"No candidates returned. Response: {response}")

    candidate = response.candidates[0]
    if not candidate.content or not candidate.content.parts:
        # Check for safety finish reason
        finish_reason = candidate.finish_reason
        raise RuntimeError(f"No content returned. Finish reason: {finish_reason}. Response: {response}")

    for part in candidate.content.parts:
        if part.inline_data is not None:
             mime = part.inline_data.mime_type
             b64 = base64.b64encode(part.inline_data.data).decode("utf-8")
             return f"data:{mime};base64,{b64}"

    raise RuntimeError("No image data found in response parts.")
