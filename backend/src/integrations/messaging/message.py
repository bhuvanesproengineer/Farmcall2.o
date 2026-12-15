import asyncio
import re
from fastapi import HTTPException
from twilio.base.exceptions import TwilioRestException
from twilio.rest import Client

from src.utils.settings import settings

SMS_FALLBACK_STATUSES = frozenset({
    "failed",
    "busy",
    "no-answer",
    "no_answer",
    "not-answered",
    "not_answered",
    "not answered",
})


def should_send_sms_fallback(call_status: str, previous_status: str) -> bool:
    """Return True when a call transitions into a failed, busy, or unanswered state."""
    current = (call_status or "").strip().lower()
    previous = (previous_status or "").strip().lower()
    return current in SMS_FALLBACK_STATUSES and previous not in SMS_FALLBACK_STATUSES


def format_transcript_two_lines(transcript: str) -> str:
    """Format an alert transcript into two balanced lines for SMS fallback."""
    cleaned = re.sub(r"\s+", " ", transcript or "").strip()
    if not cleaned:
        return ""

    sentences = [s.strip() for s in re.split(r"(?<=[.।])\s+", cleaned) if s.strip()]
    if len(sentences) >= 2:
        mid = (len(sentences) + 1) // 2
        return f"{' '.join(sentences[:mid])}\n{' '.join(sentences[mid:])}"

    words = cleaned.split(" ")
    if len(words) >= 2:
        mid = (len(words) + 1) // 2
        return f"{' '.join(words[:mid])}\n{' '.join(words[mid:])}"

    return cleaned


def _format_phone_number(phone_number: str) -> str:
    """Ensure the destination phone number has an E.164 prefix, defaulting to +91."""
    cleaned = phone_number.strip() if phone_number else ""
    if not cleaned:
        raise HTTPException(
            status_code=400,
            detail="Phone number is required",
        )
    if cleaned.startswith("+"):
        return cleaned
    if len(cleaned) == 12 and cleaned.startswith("91") and cleaned.isdigit():
        return f"+{cleaned}"
    return f"+91{cleaned}"


def _send_twilio_sms(phone_number: str, msg: str) -> str:
    """Send an SMS via Twilio REST client and return the message SID."""
    client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
    message = client.messages.create(
        body=msg,
        from_=settings.TWILIO_PHONE_NUMBER,
        to=phone_number,
    )
    return message.sid


async def send_message(msg: str, phone_number: str) -> str:
    """
    Send an SMS message to phone_number using Twilio credentials from settings.py.
    """
    cleaned_msg = msg.strip() if msg else ""
    if not cleaned_msg:
        raise HTTPException(
            status_code=400,
            detail="Message text cannot be empty",
        )

    if not all([
        settings.TWILIO_ACCOUNT_SID,
        settings.TWILIO_AUTH_TOKEN,
        settings.TWILIO_PHONE_NUMBER,
    ]):
        raise HTTPException(
            status_code=500,
            detail="Twilio credentials are not configured in environment variables.",
        )

    formatted_number = _format_phone_number(phone_number)

    try:
        return await asyncio.to_thread(
            _send_twilio_sms,
            formatted_number,
            cleaned_msg,
        )
    except TwilioRestException as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Twilio message failed ({exc.status}): {exc.msg}",
        ) from exc
