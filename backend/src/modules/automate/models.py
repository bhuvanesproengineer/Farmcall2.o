from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Integer, String

from src.utils.db import Base


class AutomateScheduleModel(Base):
    """Persisted daily and weekly automated weather call schedules."""

    __tablename__ = "automate_schedules"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    mode = Column(String(20), unique=True, nullable=False, index=True)
    schedule_date = Column(String(20), nullable=True)
    day_of_week = Column(String(20), nullable=True)
    call_time = Column(String(10), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    next_run_at = Column(String(40), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
