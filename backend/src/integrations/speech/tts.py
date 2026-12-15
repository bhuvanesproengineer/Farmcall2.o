import asyncio
import os
import tempfile
import httpx
from fastapi import HTTPException
from src.utils.settings import settings

# Move this back to your .env / settings.py once tested

MURF_GENERATE_URL = "https://api.murf.ai/v1/speech/generate"

LANGUAGE_LOCALE_MAP = {
    "English": "en-IN",
    "Telugu": "te-IN",
    "Tamil": "ta-IN",
    "Hindi": "hi-IN",
    "Kannada": "kn-IN",
    "Malayalam": "ml-IN",
}


async def text_to_speech(
    script: str,
    language: str = "English",
    voice_id: str = "en-US-natalie",
) -> str:
    """Generates speech via Murf AI and returns the playable audioFile URL."""
    if not script or not script.strip():
        raise HTTPException(
            status_code=400,
            detail="TTS script cannot be empty.",
        )

    if not settings.MURF_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="MURF_API_KEY is not configured in environment variables.",
        )

    lang_key = language.strip().capitalize() if language else "English"
    locale = LANGUAGE_LOCALE_MAP.get(lang_key, "en-IN")

    headers = {
        "api-key": settings.MURF_API_KEY,
        "Content-Type": "application/json",
    }

    payload = {
        "voiceId": voice_id,
        "text": script,
        "locale": locale,
        "format": "MP3",
        "channelType": "MONO",
        "sampleRate": 24000,
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(MURF_GENERATE_URL, json=payload, headers=headers)

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Murf AI TTS failed ({response.status_code}): {response.text}",
        )

    data = response.json()
    audio_url = data.get("audioFile")

    if not audio_url:
        raise HTTPException(
            status_code=502,
            detail="Murf AI returned a 200 response but no audioFile URL was found.",
        )

    return audio_url


async def play_audio_locally(audio_url: str) -> str:
    """Downloads the Murf AI MP3 to a temp file and plays it on your Windows laptop."""
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(audio_url)
        resp.raise_for_status()

    tmp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".mp3")
    tmp_file.write(resp.content)
    tmp_file.close()

    os.startfile(tmp_file.name)
    return tmp_file.name


