from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class TestAlertRequest(BaseModel):
    farmer_name: str = Field(..., min_length=1, max_length=100)
    gender: Optional[str] = Field(default="Male", max_length=20)
    phone_number: str = Field(..., min_length=10, max_length=20)
    language: str = Field(default="English", min_length=2, max_length=30)
    address: str = Field(..., min_length=2, max_length=300)


class VillageAlertRequest(BaseModel):
    village: str = Field(..., min_length=1, max_length=150)


class WeatherCallHistoryResponseSchema(BaseModel):
    id: int
    call_sid: str
    farmer_name: str
    call_status: str
    message_status: Optional[str] = "not_sent"
    call_duration_sec: Optional[int] = None
    transcript: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class WeatherCallHistoryUpdateSchema(BaseModel):
    call_status: Optional[str] = Field(None, min_length=1, max_length=32)
    message_status: Optional[str] = Field(None, min_length=1, max_length=32)
    call_duration_sec: Optional[int] = Field(None, ge=0)
    transcript: Optional[str] = None
