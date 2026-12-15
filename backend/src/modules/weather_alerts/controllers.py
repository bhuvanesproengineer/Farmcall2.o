import asyncio
import re
from datetime import datetime, timezone
from typing import Any, Callable, Dict, Optional

from fastapi import HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from src.modules.register_farmers.models import FarmerModel
from src.modules.weather_alerts.dtos import (
    TestAlertRequest,
    VillageAlertRequest,
    WeatherCallHistoryUpdateSchema,
)
from src.modules.weather_alerts.models import WeatherCallHistory

# Integrations
from src.integrations.geolocation.location import get_coordinates
from src.integrations.weather_provider.weather import get_hourly_and_weekly_weather
from src.integrations.llm_transcription_summary.llm import generate_voice_script
from src.integrations.speech.tts import text_to_speech
from src.integrations.telephony.call import call_farmer_and_play_audio
from src.integrations.messaging.message import (
    format_transcript_two_lines,
    send_message,
    should_send_sms_fallback,
)

# Weather Alert Business Logic
from src.modules.weather_alerts.services.business import (
    attach_regional_example,
    build_monday_weekly_outlook,
    evaluate_emergency_rain_alert,
)

_FALLBACK_RAIN_SUMMARY = (
    "Rain is expected this evening. Complete pesticide spraying in the morning, "
    "cover harvested crops, and keep field drainage clear."
)
_FALLBACK_WEEKLY_SUMMARY = (
    "This week looks dry and clear with no rain expected. "
    "It is a good week for scheduled pesticide spraying, harvesting, and sun-drying crops."
)


async def _execute_alert_pipeline(
    *,
    farmer_name: str,
    phone_number: str,
    language: str,
    village_name: str,
    latitude: float,
    longitude: float,
    rule_fn: Callable[..., Dict[str, Any]],
    fallback_summary: str,
    is_weekly: bool = False,
) -> tuple[Dict[str, Any], Dict[str, Any]]:
    """Run weather fetch -> business rule -> LLM script -> TTS audio -> Twilio call."""
    weather_data = await get_hourly_and_weekly_weather(
        latitude=latitude,
        longitude=longitude,
    )

    decision = rule_fn(weather_data, language=language)
    transcript_input = decision.get("transcript") or attach_regional_example(
        fallback_summary,
        language,
        is_weekly=is_weekly,
    )

    transcript_script = await generate_voice_script(
        language=language,
        farmer_name=farmer_name,
        village_name=village_name,
        transcript=transcript_input,
    )

    audio_url = await text_to_speech(
        script=transcript_script,
        language=language,
    )

    call_sid = await call_farmer_and_play_audio(
        farmer_number=phone_number,
        audio_url=audio_url,
    )

    result = {
        "farmer_name": farmer_name,
        "village": village_name,
        "coordinates": {"latitude": latitude, "longitude": longitude},
        "transcript": transcript_script,
        "audio_url": audio_url,
        "call_sid": call_sid,
    }
    return result, decision


async def _execute_rain_alert_pipeline(
    *,
    farmer_name: str,
    phone_number: str,
    language: str,
    village_name: str,
    latitude: float,
    longitude: float,
) -> Dict[str, Any]:
    """Run emergency rain alert pipeline and attach rain_detected_today flag."""
    result, rain_decision = await _execute_alert_pipeline(
        farmer_name=farmer_name,
        phone_number=phone_number,
        language=language,
        village_name=village_name,
        latitude=latitude,
        longitude=longitude,
        rule_fn=evaluate_emergency_rain_alert,
        fallback_summary=_FALLBACK_RAIN_SUMMARY,
    )
    result["rain_detected_today"] = rain_decision.get("should_call", False)
    return result


async def handle_rain_test_alert(payload: TestAlertRequest):
    """
    Stateless Test Pipeline (No DB required):
    1. Address -> Latitude & Longitude
    2. Coordinates -> Hourly & Weekly Weather -> Emergency Rain Decision -> LLM -> TTS -> Twilio Call
    """
    latitude, longitude = await asyncio.to_thread(get_coordinates, payload.address)
    result = await _execute_rain_alert_pipeline(
        farmer_name=payload.farmer_name,
        phone_number=payload.phone_number,
        language=payload.language,
        village_name=payload.address,
        latitude=latitude,
        longitude=longitude,
    )
    return {"status": "TEST_CALL_TRIGGERED", **result}


async def handle_weekly_test_alert(payload: TestAlertRequest):
    """
    Stateless Weekly Outlook Test Pipeline (No DB required):
    1. Address -> Latitude & Longitude
    2. Coordinates -> Hourly & Weekly Weather -> Weekly Outlook (business.py) -> LLM -> TTS -> Twilio Call
    """
    latitude, longitude = await asyncio.to_thread(get_coordinates, payload.address)
    result, weekly_decision = await _execute_alert_pipeline(
        farmer_name=payload.farmer_name,
        phone_number=payload.phone_number,
        language=payload.language,
        village_name=payload.address,
        latitude=latitude,
        longitude=longitude,
        rule_fn=build_monday_weekly_outlook,
        fallback_summary=_FALLBACK_WEEKLY_SUMMARY,
        is_weekly=True,
    )
    return {
        "status": "WEEKLY_TEST_CALL_TRIGGERED",
        **result,
        "rainy_days": weekly_decision.get("rainy_days", []),
    }


def _record_call_initiated(
    db: Session,
    call_sid: str,
    farmer_id: int,
    transcript: str,
) -> None:
    """Persist an initiated outbound call row in weather_call_history."""
    history = WeatherCallHistory(
        call_sid=call_sid,
        farmer_id=farmer_id,
        call_status="initiated",
        message_status="not_sent",
        transcript=transcript,
    )
    try:
        db.add(history)
        db.commit()
    except Exception:
        db.rollback()
        raise


def _get_farmers_by_village(db: Session, village: str) -> list[FarmerModel]:
    """Fetch farmers whose village_or_street matches village case-insensitively."""
    cleaned_village = village.strip() if village else ""
    if not cleaned_village:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Village cannot be empty",
        )
    return (
        db.query(FarmerModel)
        .filter(func.lower(func.trim(FarmerModel.village_or_street)) == cleaned_village.lower())
        .all()
    )


async def _broadcast_weather_alert_to_farmers(
    *,
    farmers: list[FarmerModel],
    db: Session,
    rule_fn: Callable[..., Dict[str, Any]],
    fallback_summary: str,
    is_weekly: bool = False,
    empty_status: str = "NO_FARMERS_FOUND",
) -> Dict[str, Any]:
    """Run DB-backed weather alert pipeline for each farmer and record initiated calls."""
    if not farmers:
        return {
            "status": empty_status,
            "total_farmers": 0,
            "calls_triggered": 0,
            "skipped_no_coordinates": 0,
            "failed_calls": 0,
            "results": [],
        }

    calls_triggered = 0
    skipped_no_coordinates = 0
    failed_calls = 0
    results = []

    for farmer in farmers:
        if farmer.latitude is None or farmer.longitude is None:
            skipped_no_coordinates += 1
            results.append({
                "farmer_id": farmer.id,
                "farmer_name": farmer.farmer_name,
                "status": "SKIPPED_MISSING_COORDINATES",
            })
            continue

        try:
            call_result, decision = await _execute_alert_pipeline(
                farmer_name=farmer.farmer_name,
                phone_number=farmer.phone_number,
                language=farmer.language,
                village_name=farmer.village_or_street,
                latitude=farmer.latitude,
                longitude=farmer.longitude,
                rule_fn=rule_fn,
                fallback_summary=fallback_summary,
                is_weekly=is_weekly,
            )
            if is_weekly:
                call_result["rainy_days"] = decision.get("rainy_days", [])
            else:
                call_result["rain_detected_today"] = decision.get("should_call", False)

            _record_call_initiated(
                db,
                call_result["call_sid"],
                farmer.id,
                call_result["transcript"],
            )
            calls_triggered += 1
            results.append({
                "farmer_id": farmer.id,
                "status": "CALL_TRIGGERED",
                **call_result,
            })
        except HTTPException as exc:
            failed_calls += 1
            results.append({
                "farmer_id": farmer.id,
                "farmer_name": farmer.farmer_name,
                "status": "FAILED",
                "detail": exc.detail,
            })
        except Exception:
            failed_calls += 1
            results.append({
                "farmer_id": farmer.id,
                "farmer_name": farmer.farmer_name,
                "status": "FAILED",
                "detail": "Unexpected error while processing farmer alert",
            })

    return {
        "status": "COMPLETED",
        "total_farmers": len(farmers),
        "calls_triggered": calls_triggered,
        "skipped_no_coordinates": skipped_no_coordinates,
        "failed_calls": failed_calls,
        "results": results,
    }


async def handle_rain_all_farmers_alert(db: Session):
    """Broadcast emergency rain alerts to all farmers stored in DB."""
    farmers = db.query(FarmerModel).all()
    return await _broadcast_weather_alert_to_farmers(
        farmers=farmers,
        db=db,
        rule_fn=evaluate_emergency_rain_alert,
        fallback_summary=_FALLBACK_RAIN_SUMMARY,
        is_weekly=False,
    )


async def handle_rain_village_alert(payload: VillageAlertRequest, db: Session):
    """Broadcast emergency rain alerts to farmers in the specified village."""
    farmers = _get_farmers_by_village(db, payload.village)
    summary = await _broadcast_weather_alert_to_farmers(
        farmers=farmers,
        db=db,
        rule_fn=evaluate_emergency_rain_alert,
        fallback_summary=_FALLBACK_RAIN_SUMMARY,
        is_weekly=False,
        empty_status="NO_FARMERS_FOUND_IN_VILLAGE",
    )
    return {"village": payload.village.strip(), **summary}


async def handle_weekly_all_farmers_alert(db: Session):
    """Broadcast weekly forecast alerts to all farmers stored in DB."""
    farmers = db.query(FarmerModel).all()
    return await _broadcast_weather_alert_to_farmers(
        farmers=farmers,
        db=db,
        rule_fn=build_monday_weekly_outlook,
        fallback_summary=_FALLBACK_WEEKLY_SUMMARY,
        is_weekly=True,
    )


async def handle_weekly_village_alert(payload: VillageAlertRequest, db: Session):
    """Broadcast weekly forecast alerts to farmers in the specified village."""
    farmers = _get_farmers_by_village(db, payload.village)
    summary = await _broadcast_weather_alert_to_farmers(
        farmers=farmers,
        db=db,
        rule_fn=build_monday_weekly_outlook,
        fallback_summary=_FALLBACK_WEEKLY_SUMMARY,
        is_weekly=True,
        empty_status="NO_FARMERS_FOUND_IN_VILLAGE",
    )
    return {"village": payload.village.strip(), **summary}


async def handle_twilio_call_status_webhook(
    request: Request,
    db: Session,
) -> Dict[str, Any]:
    """Update call_status and call_duration_sec from a Twilio status callback."""
    data = (
        await request.json()
        if "application/json" in request.headers.get("content-type", "")
        else await request.form()
    )
    if not isinstance(data, dict) and not hasattr(data, "get"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid webhook payload",
        )

    call_sid = str(data.get("CallSid") or data.get("call_sid") or "").strip()
    call_status = str(data.get("CallStatus") or data.get("call_status") or "").strip()
    if not call_sid or not call_status:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CallSid and CallStatus are required",
        )

    raw_duration = data.get("CallDuration")
    if raw_duration is None:
        raw_duration = data.get("call_duration_sec")
    call_duration_sec: Optional[int] = None
    if raw_duration is not None and str(raw_duration).strip() != "":
        try:
            call_duration_sec = int(str(raw_duration).strip())
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="CallDuration must be an integer",
            ) from exc

    history = (
        db.query(WeatherCallHistory)
        .filter(WeatherCallHistory.call_sid == call_sid)
        .first()
    )
    if not history:
        return {"status": "IGNORED_UNTRACKED_CALL", "call_sid": call_sid}

    previous_status = history.call_status or ""
    history.call_status = call_status[:32]
    if call_duration_sec is not None:
        history.call_duration_sec = call_duration_sec
    history.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(history)

    response_payload: Dict[str, Any] = {
        "status": "UPDATED",
        "call_sid": history.call_sid,
        "farmer_id": history.farmer_id,
        "call_status": history.call_status,
        "message_status": history.message_status or "not_sent",
        "call_duration_sec": history.call_duration_sec,
    }

    if should_send_sms_fallback(call_status, previous_status):
        farmer = (
            db.query(FarmerModel)
            .filter(FarmerModel.id == history.farmer_id)
            .first()
        )
        sms_msg = format_transcript_two_lines(history.transcript or "")
        if farmer and sms_msg:
            try:
                message_sid = await send_message(
                    msg=sms_msg,
                    phone_number=farmer.phone_number,
                )
                history.message_status = "sent"
                response_payload["sms_fallback"] = {
                    "sent": True,
                    "message_sid": message_sid,
                }
            except HTTPException as exc:
                history.message_status = "failed"
                response_payload["sms_fallback"] = {
                    "sent": False,
                    "detail": exc.detail,
                }
        else:
            history.message_status = "failed"
            response_payload["sms_fallback"] = {
                "sent": False,
                "detail": "Missing farmer or transcript for SMS fallback",
            }
        history.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(history)
        response_payload["message_status"] = history.message_status

    return response_payload


def _serialize_weather_history(history: WeatherCallHistory, farmer_name: str) -> Dict[str, Any]:
    return {
        "id": history.id,
        "call_sid": history.call_sid,
        "farmer_name": farmer_name,
        "call_status": history.call_status,
        "message_status": history.message_status or "not_sent",
        "call_duration_sec": history.call_duration_sec,
        "transcript": history.transcript,
        "created_at": history.created_at,
        "updated_at": history.updated_at,
    }


def handle_get_weather_call_history(db: Session):
    """Return weather alert call history joined with farmer_data, newest first."""
    rows = (
        db.query(WeatherCallHistory, FarmerModel.farmer_name)
        .join(FarmerModel, WeatherCallHistory.farmer_id == FarmerModel.id)
        .order_by(WeatherCallHistory.created_at.desc())
        .all()
    )
    return [_serialize_weather_history(history, farmer_name) for history, farmer_name in rows]


def handle_update_weather_call_history(
    history_id: int,
    payload: WeatherCallHistoryUpdateSchema,
    db: Session,
):
    """Update fields on an existing weather_call_history entry."""
    row = (
        db.query(WeatherCallHistory, FarmerModel.farmer_name)
        .join(FarmerModel, WeatherCallHistory.farmer_id == FarmerModel.id)
        .filter(WeatherCallHistory.id == history_id)
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Weather call history record not found",
        )
    history, farmer_name = row
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if value is not None:
            setattr(history, field, value)
    history.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(history)
    return _serialize_weather_history(history, farmer_name)


def handle_clear_weather_call_history(db: Session) -> Dict[str, Any]:
    """Delete all records from weather_call_history."""
    deleted_count = db.query(WeatherCallHistory).delete(synchronize_session=False)
    db.commit()
    return {"status": "CLEARED", "deleted_count": deleted_count}