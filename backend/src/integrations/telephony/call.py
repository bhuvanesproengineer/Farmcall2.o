import asyncio
from typing import Optional
from fastapi import HTTPException
from twilio.rest import Client
from twilio.twiml.voice_response import VoiceResponse
from twilio.base.exceptions import TwilioRestException

from src.utils.settings import settings


def _format_phone_number(phone_number: str) -> str:
    """Ensure the destination phone number has an E.164 prefix, defaulting to +91."""
    cleaned = phone_number.strip() if phone_number else ""
    if not cleaned:
        raise HTTPException(
            status_code=400,
            detail="Farmer phone number is required",
        )
    if cleaned.startswith("+"):
        return cleaned
    if len(cleaned) == 12 and cleaned.startswith("91") and cleaned.isdigit():
        return f"+{cleaned}"
    return f"+91{cleaned}"


def _trigger_twilio_call(
    farmer_number: str,
    audio_url: str,
    status_callback_url: Optional[str] = None,
) -> str:
    """Builds inline <Play> TwiML and places the outbound Twilio call."""
    twiml_response = VoiceResponse()
    twiml_response.play(audio_url)

    client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
    call_params = {
        "to": farmer_number,
        "from_": settings.TWILIO_PHONE_NUMBER,
        "twiml": str(twiml_response),
    }
    callback_url = (
        status_callback_url
        if status_callback_url is not None
        else settings.TWILIO_STATUS_CALLBACK_URL
    )
    if callback_url:
        call_params["status_callback"] = callback_url
        call_params["status_callback_event"] = [
            "initiated",
            "ringing",
            "answered",
            "completed",
        ]
        call_params["status_callback_method"] = "POST"

    call = client.calls.create(**call_params)
    return call.sid


async def call_farmer_and_play_audio(
    farmer_number: str,
    audio_url: str,
    status_callback_url: Optional[str] = None,
) -> str:
    """
    Takes farmer_number and audio_url, places an outbound call using credentials
    from settings.py, and plays the audio file when the farmer answers.
    """
    if not all([
        settings.TWILIO_ACCOUNT_SID,
        settings.TWILIO_AUTH_TOKEN,
        settings.TWILIO_PHONE_NUMBER,
    ]):
        raise HTTPException(
            status_code=500,
            detail="Twilio credentials are not configured in environment variables.",
        )

    formatted_number = _format_phone_number(farmer_number)

    try:
        call_sid = await asyncio.to_thread(
            _trigger_twilio_call,
            formatted_number,
            audio_url,
            status_callback_url,
        )
        return call_sid

    except TwilioRestException as e:
        raise HTTPException(
            status_code=502,
            detail=f"Twilio call failed ({e.status}): {e.msg}",
        )