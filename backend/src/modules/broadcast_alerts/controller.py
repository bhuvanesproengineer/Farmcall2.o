import re
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from src.integrations.llm_transcription_summary.llm import generate_voice_script
from src.integrations.messaging.message import (
    format_transcript_two_lines,
    send_message,
    should_send_sms_fallback,
)
from src.integrations.speech.tts import text_to_speech
from src.integrations.telephony.call import call_farmer_and_play_audio
from src.modules.broadcast_alerts.dtos import (
    BroadcastAllRequest,
    BroadcastCallHistoryUpdateSchema,
    BroadcastTestRequest,
    BroadcastVillageRequest,
)
from src.modules.broadcast_alerts.models import BroadcastCallHistory
from src.modules.register_farmers.models import FarmerModel
from src.utils.settings import settings


def _get_broadcast_status_callback_url() -> Optional[str]:
    """Resolve Twilio webhook URL targeting broadcast_alerts status updates."""
    if not settings.TWILIO_STATUS_CALLBACK_URL:
        return None
    if "/weather-alerts/" in settings.TWILIO_STATUS_CALLBACK_URL:
        return settings.TWILIO_STATUS_CALLBACK_URL.replace(
            "/weather-alerts/",
            "/broadcast-alerts/",
            1,
        )
    return settings.TWILIO_STATUS_CALLBACK_URL


def _record_broadcast_call_initiated(
    db: Session,
    *,
    call_sid: str,
    farmer_id: int,
    emergency_message: str,
    transcript: str,
) -> None:
    """Persist an initiated broadcast call row in broadcast_call_history."""
    history = BroadcastCallHistory(
        call_sid=call_sid,
        farmer_id=farmer_id,
        emergency_message=emergency_message,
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


async def _execute_broadcast_pipeline(
    *,
    farmer_name: str,
    phone_number: str,
    gender: Optional[str],
    language: str,
    village_name: str,
    emergency_message: str,
) -> Dict[str, Any]:
    """Translate broadcast message -> TTS audio -> outbound Twilio call."""
    advisory_input = (
        f"EMERGENCY BROADCAST MESSAGE:\n{emergency_message.strip()}\n\n"
        f"Speak directly to {farmer_name} ({gender or 'Farmer'}) "
        f"in {village_name} in a warm, clear, urgent tone."
    )

    transcript_script = await generate_voice_script(
        language=language,
        farmer_name=farmer_name,
        village_name=village_name,
        transcript=advisory_input,
    )

    audio_url = await text_to_speech(
        script=transcript_script,
        language=language,
    )

    call_sid = await call_farmer_and_play_audio(
        farmer_number=phone_number,
        audio_url=audio_url,
        status_callback_url=_get_broadcast_status_callback_url(),
    )

    return {
        "farmer_name": farmer_name,
        "gender": gender,
        "village_name": village_name,
        "language": language,
        "emergency_message": emergency_message,
        "transcript": transcript_script,
        "audio_url": audio_url,
        "call_sid": call_sid,
    }


async def _broadcast_to_farmers(
    *,
    farmers: list[FarmerModel],
    emergency_message: str,
    db: Session,
    empty_status: str = "NO_FARMERS_FOUND",
) -> Dict[str, Any]:
    """Execute broadcast call pipeline for each farmer from DB and record history."""
    if not farmers:
        return {
            "status": empty_status,
            "total_farmers": 0,
            "calls_triggered": 0,
            "failed_calls": 0,
            "results": [],
        }

    calls_triggered = 0
    failed_calls = 0
    results = []

    for farmer in farmers:
        try:
            call_result = await _execute_broadcast_pipeline(
                farmer_name=farmer.farmer_name,
                phone_number=farmer.phone_number,
                gender=farmer.gender,
                language=farmer.language,
                village_name=farmer.village_or_street,
                emergency_message=emergency_message,
            )
            _record_broadcast_call_initiated(
                db,
                call_sid=call_result["call_sid"],
                farmer_id=farmer.id,
                emergency_message=emergency_message,
                transcript=call_result["transcript"],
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
                "detail": "Unexpected error while processing broadcast alert",
            })

    return {
        "status": "COMPLETED",
        "total_farmers": len(farmers),
        "calls_triggered": calls_triggered,
        "failed_calls": failed_calls,
        "results": results,
    }


async def handle_broadcast_test_alert(payload: BroadcastTestRequest):
    """Stateless Broadcast Test Pipeline (No DB or geolocation required)."""
    result = await _execute_broadcast_pipeline(
        farmer_name=payload.farmer_name,
        phone_number=payload.phone_number,
        gender=payload.gender,
        language=payload.language,
        village_name=payload.village_name,
        emergency_message=payload.emergency_message,
    )
    return {"status": "BROADCAST_TEST_CALL_TRIGGERED", **result}


async def handle_broadcast_all_farmers_alert(
    payload: BroadcastAllRequest,
    db: Session,
):
    """Broadcast emergency message calls to all farmers registered in DB."""
    farmers = db.query(FarmerModel).all()
    return await _broadcast_to_farmers(
        farmers=farmers,
        emergency_message=payload.emergency_message,
        db=db,
    )


async def handle_broadcast_village_alert(
    payload: BroadcastVillageRequest,
    db: Session,
):
    """Broadcast emergency message calls to farmers in the specified village."""
    cleaned_village = payload.village_name.strip() if payload.village_name else ""
    if not cleaned_village:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Village name cannot be empty",
        )

    farmers = (
        db.query(FarmerModel)
        .filter(
            func.lower(func.trim(FarmerModel.village_or_street))
            == cleaned_village.lower()
        )
        .all()
    )
    summary = await _broadcast_to_farmers(
        farmers=farmers,
        emergency_message=payload.emergency_message,
        db=db,
        empty_status="NO_FARMERS_FOUND_IN_VILLAGE",
    )
    return {"village_name": cleaned_village, **summary}


async def handle_broadcast_call_status_webhook(
    request: Request,
    db: Session,
) -> Dict[str, Any]:
    """Update broadcast_call_history from Twilio webhook and SMS fallback if failed."""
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
        db.query(BroadcastCallHistory)
        .filter(BroadcastCallHistory.call_sid == call_sid)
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


def _serialize_broadcast_history(history: BroadcastCallHistory, farmer_name: str) -> Dict[str, Any]:
    return {
        "id": history.id,
        "call_sid": history.call_sid,
        "farmer_name": farmer_name,
        "emergency_message": history.emergency_message,
        "call_status": history.call_status,
        "message_status": history.message_status or "not_sent",
        "call_duration_sec": history.call_duration_sec,
        "transcript": history.transcript,
        "created_at": history.created_at,
        "updated_at": history.updated_at,
    }


def handle_get_broadcast_call_history(db: Session):
    """Return broadcast alert call history joined with farmer_data, newest first."""
    rows = (
        db.query(BroadcastCallHistory, FarmerModel.farmer_name)
        .join(FarmerModel, BroadcastCallHistory.farmer_id == FarmerModel.id)
        .order_by(BroadcastCallHistory.created_at.desc())
        .all()
    )
    return [_serialize_broadcast_history(history, farmer_name) for history, farmer_name in rows]


def handle_update_broadcast_call_history(
    history_id: int,
    payload: BroadcastCallHistoryUpdateSchema,
    db: Session,
):
    """Update fields on an existing broadcast_call_history entry."""
    row = (
        db.query(BroadcastCallHistory, FarmerModel.farmer_name)
        .join(FarmerModel, BroadcastCallHistory.farmer_id == FarmerModel.id)
        .filter(BroadcastCallHistory.id == history_id)
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Broadcast call history record not found",
        )
    history, farmer_name = row
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if value is not None:
            setattr(history, field, value)
    history.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(history)
    return _serialize_broadcast_history(history, farmer_name)


def handle_clear_broadcast_call_history(db: Session) -> Dict[str, Any]:
    """Delete all records from broadcast_call_history."""
    deleted_count = db.query(BroadcastCallHistory).delete(synchronize_session=False)
    db.commit()
    return {"status": "CLEARED", "deleted_count": deleted_count}
