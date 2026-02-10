from fastapi import APIRouter, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import io

from backend.app.services.speech import transcribe_audio, text_to_speech, text_to_speech_stream

router = APIRouter()


class TranscribeResponse(BaseModel):
    text: str


class TTSRequest(BaseModel):
    text: str
    voice: str = "Kore"


@router.post("/speech/transcribe", response_model=TranscribeResponse)
async def transcribe_endpoint(audio: UploadFile = File(...)):
    try:
        audio_bytes = await audio.read()
        mime_type = audio.content_type or "audio/webm"
        text = transcribe_audio(audio_bytes, mime_type)
        return TranscribeResponse(text=text)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/speech/tts")
async def tts_endpoint(req: TTSRequest):
    try:
        wav_bytes = text_to_speech(req.text, voice=req.voice)
        return StreamingResponse(
            io.BytesIO(wav_bytes),
            media_type="audio/wav",
            headers={"Content-Disposition": "inline; filename=speech.wav"},
        )
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/speech/tts/stream")
async def tts_stream_endpoint(req: TTSRequest):
    """Stream raw PCM audio chunks (24kHz, 16-bit, mono) as they arrive."""
    try:
        return StreamingResponse(
            text_to_speech_stream(req.text, voice=req.voice),
            media_type="application/octet-stream",
        )
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
