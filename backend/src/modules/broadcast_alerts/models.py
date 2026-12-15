from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text

from src.utils.db import Base


class BroadcastCallHistory(Base):
    __tablename__ = "broadcast_call_history"

    id = Column(Integer, primary_key=True, index=True)
    call_sid = Column(String(64), unique=True, index=True, nullable=False)
    farmer_id = Column(
        Integer,
        ForeignKey("farmer_data.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    emergency_message = Column(Text, nullable=True)
    call_status = Column(String(32), nullable=False, default="initiated")
    message_status = Column(String(32), nullable=True, default="not_sent")
    call_duration_sec = Column(Integer, nullable=True)
    transcript = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
