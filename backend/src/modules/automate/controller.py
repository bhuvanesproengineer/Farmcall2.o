import asyncio
import logging
from datetime import date, datetime, timedelta, timezone
from typing import Awaitable, Callable, Dict, Optional

from sqlalchemy.orm import Session

from src.modules.automate.dtos import (
    AutomateStatusResponse,
    DailyScheduleRequest,
    ScheduleResponse,
    WeeklyScheduleRequest,
)
from src.modules.automate.models import AutomateScheduleModel
from src.modules.weather_alerts.controllers import (
    handle_rain_all_farmers_alert,
    handle_weekly_all_farmers_alert,
)
from src.utils.db import SessionLocal

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30))

WEEKDAY_INDEX: Dict[str, int] = {
    "Monday": 0,
    "Tuesday": 1,
    "Wednesday": 2,
    "Thursday": 3,
    "Friday": 4,
    "Saturday": 5,
    "Sunday": 6,
}

# In-memory registry of active scheduler tasks keyed by mode ("daily" | "weekly").
_active_tasks: Dict[str, asyncio.Task] = {}


def _parse_hh_mm(call_time: str) -> tuple[int, int]:
    hour_str, minute_str = call_time.split(":", 1)
    return int(hour_str), int(minute_str)


def compute_next_daily_run(call_time: str, now: Optional[datetime] = None) -> datetime:
    """Return the next IST datetime matching HH:MM for daily execution."""
    current = (now or datetime.now(IST)).astimezone(IST)
    hour, minute = _parse_hh_mm(call_time)
    candidate = current.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if candidate <= current:
        candidate += timedelta(days=1)
    return candidate


def compute_next_weekly_run(
    day_of_week: Optional[str] = None,
    call_time: str = "07:00",
    now: Optional[datetime] = None,
    schedule_date: Optional[str] = None,
) -> datetime:
    """Return the next IST datetime for weekly execution from schedule_date or weekday."""
    current = (now or datetime.now(IST)).astimezone(IST)
    hour, minute = _parse_hh_mm(call_time)

    if schedule_date:
        parsed_date = date.fromisoformat(schedule_date)
        candidate = datetime(
            parsed_date.year,
            parsed_date.month,
            parsed_date.day,
            hour,
            minute,
            tzinfo=IST,
        )
        while candidate <= current:
            candidate += timedelta(days=7)
        return candidate

    target_weekday = WEEKDAY_INDEX[day_of_week or "Monday"]
    days_ahead = (target_weekday - current.weekday()) % 7
    candidate = (current + timedelta(days=days_ahead)).replace(
        hour=hour,
        minute=minute,
        second=0,
        microsecond=0,
    )
    if candidate <= current:
        candidate += timedelta(days=7)
    return candidate


async def _execute_alert_job(
    mode: str,
    alert_handler: Callable[[Session], Awaitable[object]],
) -> None:
    """Run an all-farmer alert handler using an isolated database session."""
    db = SessionLocal()
    try:
        await alert_handler(db)
        logger.info("Scheduled %s all-farmer weather alert completed.", mode)
    except Exception as exc:
        logger.error("Scheduled %s all-farmer weather alert failed: %s", mode, exc)
    finally:
        db.close()


async def _scheduler_loop(
    mode: str,
    next_run_fn: Callable[[], datetime],
    alert_handler: Callable[[Session], Awaitable[object]],
) -> None:
    """Sleep until the next scheduled IST timestamp, run the job, and repeat."""
    try:
        while True:
            next_run = next_run_fn()
            delay_seconds = max(0.0, (next_run - datetime.now(IST)).total_seconds())
            await asyncio.sleep(delay_seconds)
            await _execute_alert_job(mode, alert_handler)
    except asyncio.CancelledError:
        logger.info("Cancelled %s automation schedule task.", mode)
        raise


def _upsert_schedule_record(
    db: Session,
    mode: str,
    call_time: str,
    schedule_date: Optional[str],
    day_of_week: Optional[str],
    next_run_at: str,
) -> AutomateScheduleModel:
    """Create or update the persisted schedule row for daily or weekly mode."""
    record = db.query(AutomateScheduleModel).filter(AutomateScheduleModel.mode == mode).first()
    if record is None:
        record = AutomateScheduleModel(
            mode=mode,
            schedule_date=schedule_date,
            day_of_week=day_of_week,
            call_time=call_time,
            is_active=True,
            next_run_at=next_run_at,
        )
        db.add(record)
    else:
        record.schedule_date = schedule_date
        record.day_of_week = day_of_week
        record.call_time = call_time
        record.is_active = True
        record.next_run_at = next_run_at

    db.commit()
    db.refresh(record)
    return record


def _replace_schedule(
    db: Session,
    mode: str,
    call_time: str,
    schedule_date: Optional[str],
    day_of_week: Optional[str],
    next_run_fn: Callable[[], datetime],
    alert_handler: Callable[[Session], Awaitable[object]],
) -> ScheduleResponse:
    """Persist schedule in DB, replace any prior mode task, and start background loop."""
    next_run = next_run_fn()
    next_run_iso = next_run.isoformat()

    record = _upsert_schedule_record(
        db=db,
        mode=mode,
        call_time=call_time,
        schedule_date=schedule_date,
        day_of_week=day_of_week,
        next_run_at=next_run_iso,
    )

    existing_task = _active_tasks.pop(mode, None)
    if existing_task is not None and not existing_task.done():
        existing_task.cancel()

    task = asyncio.create_task(
        _scheduler_loop(mode=mode, next_run_fn=next_run_fn, alert_handler=alert_handler),
        name=f"automate-{mode}",
    )
    _active_tasks[mode] = task

    return ScheduleResponse(
        status="scheduled",
        mode=record.mode,
        call_time=record.call_time,
        schedule_date=record.schedule_date,
        day_of_week=record.day_of_week,
        next_run_at=record.next_run_at,
        is_active=record.is_active,
    )


async def handle_automatic_daily(
    payload: DailyScheduleRequest,
    db: Session,
) -> ScheduleResponse:
    """Persist and schedule automatic daily rain alerts for all registered farmers."""
    return _replace_schedule(
        db=db,
        mode="daily",
        call_time=payload.call_time,
        schedule_date=None,
        day_of_week=None,
        next_run_fn=lambda: compute_next_daily_run(payload.call_time),
        alert_handler=handle_rain_all_farmers_alert,
    )


async def handle_automatic_weekly(
    payload: WeeklyScheduleRequest,
    db: Session,
) -> ScheduleResponse:
    """Persist and schedule automatic weekly weather alerts for all registered farmers."""
    return _replace_schedule(
        db=db,
        mode="weekly",
        call_time=payload.call_time,
        schedule_date=payload.schedule_date,
        day_of_week=payload.day_of_week,
        next_run_fn=lambda: compute_next_weekly_run(
            day_of_week=payload.day_of_week,
            call_time=payload.call_time,
            schedule_date=payload.schedule_date,
        ),
        alert_handler=handle_weekly_all_farmers_alert,
    )


def handle_get_automate_status(db: Session) -> AutomateStatusResponse:
    """Return the persisted daily and weekly automation schedules from the database."""
    rows = db.query(AutomateScheduleModel).all()
    by_mode = {row.mode: row for row in rows}

    def _to_response(row: Optional[AutomateScheduleModel]) -> Optional[ScheduleResponse]:
        if row is None:
            return None
        task = _active_tasks.get(row.mode)
        running = bool(row.is_active and task is not None and not task.done())
        return ScheduleResponse(
            status="scheduled" if running else "saved",
            mode=row.mode,
            call_time=row.call_time,
            schedule_date=row.schedule_date,
            day_of_week=row.day_of_week,
            next_run_at=row.next_run_at,
            is_active=running or row.is_active,
        )

    return AutomateStatusResponse(
        daily=_to_response(by_mode.get("daily")),
        weekly=_to_response(by_mode.get("weekly")),
    )


async def shutdown_automate_tasks() -> None:
    """Cancel active daily/weekly background scheduler tasks on app shutdown."""
    for mode, task in list(_active_tasks.items()):
        if not task.done():
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
        _active_tasks.pop(mode, None)
