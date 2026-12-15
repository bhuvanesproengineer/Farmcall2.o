from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, func
from src.utils.db import Base


class FarmerModel(Base):
    __tablename__ = "farmer_data"

    id = Column(Integer, primary_key=True, index=True)
    farmer_name = Column(String(100), nullable=False)
    gender = Column(String(20), nullable=False)
    phone_number = Column(String(15), unique=True, index=True, nullable=False)
    language = Column(String(30), nullable=False)

    # Address & Geolocation fields
    village_or_street = Column(String(150), nullable=False)
    mandal_or_city = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False)
    pincode = Column(String(10), index=True, nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    # Link to the user who registered this farmer
    user_id = Column(
        Integer,
        ForeignKey("users_table.id", ondelete="CASCADE"),
        nullable=False,
    )

    created_at = Column(DateTime(timezone=True), server_default=func.now())