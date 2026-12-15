from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class FarmerCreateSchema(BaseModel):
    farmer_name: str = Field(..., min_length=2, max_length=100)
    gender: Literal["Male", "Female", "Other"]
    phone_number: str = Field(
        ...,
        pattern=r"^(\+91)?[6-9]\d{9}$",
        description="10-digit Indian mobile number with optional +91 prefix",
    )
    language: str = Field(..., min_length=2, max_length=30)

    # Address fields (latitude & longitude are resolved via geolocation in controller)
    village_or_street: str = Field(..., min_length=2, max_length=150)
    mandal_or_city: str = Field(..., min_length=2, max_length=100)
    district: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    pincode: str = Field(..., pattern=r"^\d{6}$", description="6-digit Indian PIN code")


class FarmerResponseSchema(BaseModel):
    id: int
    farmer_name: str
    gender: str
    phone_number: str
    language: str
    village_or_street: str
    mandal_or_city: str
    district: str
    state: str
    pincode: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    user_id: int
    created_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)
class FarmerUpdateSchema(BaseModel):
    farmer_name: Optional[str] = Field(None, min_length=2, max_length=100)
    gender: Optional[Literal["Male", "Female", "Other"]] = None
    phone_number: Optional[str] = Field(None, pattern=r"^(\+91)?[6-9]\d{9}$")
    language: Optional[str] = Field(None, min_length=2, max_length=30)
    village_or_street: Optional[str] = Field(None, min_length=2, max_length=150)
    mandal_or_city: Optional[str] = Field(None, min_length=2, max_length=100)
    district: Optional[str] = Field(None, min_length=2, max_length=100)
    state: Optional[str] = Field(None, min_length=2, max_length=100)
    pincode: Optional[str] = Field(None, pattern=r"^\d{6}$")
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)

    