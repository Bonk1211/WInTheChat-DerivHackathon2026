import io
import struct
import wave

from google.genai import types

from backend.app.services.image_gen import get_image_client


def transcribe_audio(audio_bytes: bytes, mime_type: str) -> str:
    """Send audio to Gemini Flash for speech-to-text transcription."""
    client = get_image_client()
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=[
            "Transcribe this audio exactly. Return only the transcription, no extra text.",
            types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
        ],
    )
    return response.text.strip()


def text_to_speech(text: str, voice: str = "Kore") -> bytes:
    """Send text to Gemini TTS and return WAV audio bytes."""
    client = get_image_client()
    response = client.models.generate_content(
        model="gemini-2.5-pro-preview-tts",
        contents=text,
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(
                        voice_name=voice,
                    )
                )
            ),
        ),
    )

    # Extract raw PCM data from response
    audio_data = response.candidates[0].content.parts[0].inline_data.data

    # Wrap raw PCM (24kHz, 16-bit, mono) in a WAV header
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)  # 16-bit
        wf.setframerate(24000)
        wf.writeframes(audio_data)

    return buf.getvalue()


def text_to_speech_stream(text: str, voice: str = "Kore"):
    """Stream raw PCM audio chunks (24kHz, 16-bit, mono) from Gemini TTS."""
    client = get_image_client()
    for chunk in client.models.generate_content_stream(
        model="gemini-2.5-pro-preview-tts",
        contents=text,
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(
                        voice_name=voice,
                    )
                )
            ),
        ),
    ):
        if (
            chunk.candidates
            and chunk.candidates[0].content
            and chunk.candidates[0].content.parts
        ):
            part = chunk.candidates[0].content.parts[0]
            if part.inline_data and part.inline_data.data:
                yield part.inline_data.data
