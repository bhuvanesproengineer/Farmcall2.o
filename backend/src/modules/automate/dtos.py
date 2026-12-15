from datetime import date
from typing import Literal, Optional

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, model_validator

WeekdayName = Literal[
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]


class DailyScheduleRequest(BaseModel):
    """Request payload for scheduling automatic daily weather calls."""

    model_config = ConfigDict(populate_by_name=True)

    call_time: str = Field(
        ...,
        pattern=r"^([01]\d|2[0-3]):([0-5]\d)$",
        validation_alias=AliasChoices("call_time", "callTime"),
        description="24-hour IST time in HH:MM format (e.g. '07:00').",
    )


class WeeklyScheduleRequest(BaseModel):
    """Request payload for scheduling automatic weekly weather calls."""

    model_config = ConfigDict(populate_by_name=True)

    schedule_date: Optional[str] = Field(
        default=None,
        pattern=r"^\d{4}-\d{2}-\d{2}$",
        validation_alias=AliasChoices("schedule_date", "scheduleDate", "date"),
        description="Date in YYYY-MM-DD format for weekly call scheduling.",
    )
    day_of_week: Optional[WeekdayName] = Field(
        default=None,
        validation_alias=AliasChoices("day_of_week", "dayOfWeek"),
        description="Day of the week in IST (derived from schedule_date when provided).",
    )
    call_time: str = Field(
        ...,
        pattern=r"^([01]\d|2[0-3]):([0-5]\d)$",
        validation_alias=AliasChoices("call_time", "callTime"),
        description="24-hour IST time in HH:MM format (e.g. '07:00').",
    )

    @model_validator(mode="after")
    def validate_date_or_day(self):
        if self.schedule_date:
            try:
                parsed = date.fromisoformat(self.schedule_date)
            except ValueError as exc:
                raise ValueError("Invalid calendar date for schedule_date.") from exc
            self.day_of_week = parsed.strftime("%A")
        elif not self.day_of_week:
            raise ValueError("Provide schedule_date (YYYY-MM-DD) for weekly scheduling.")
        return self


class ScheduleResponse(BaseModel):
    """Response confirming or describing a daily or weekly automation schedule."""

    status: str
    mode: Literal["daily", "weekly"]
    call_time: str
    schedule_date: Optional[str] = None
    day_of_week: Optional[str] = None
    next_run_at: Optional[str] = None
    is_active: bool = True
    timezone: str = "Asia/Kolkata"


class AutomateStatusResponse(BaseModel):
    """Current saved daily and weekly automation schedules."""

    daily: Optional[ScheduleResponse] = None
    weekly: Optional[ScheduleResponse] = None
