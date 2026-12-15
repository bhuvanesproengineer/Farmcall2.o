from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from src.modules.register_farmers.models import FarmerModel
from src.modules.register_farmers.dtos import FarmerCreateSchema, FarmerUpdateSchema
from src.modules.users.models import UserModel
from src.integrations.geolocation.location import get_coordinates

ADDRESS_FIELDS = (
    "village_or_street",
    "mandal_or_city",
    "district",
    "state",
    "pincode",
)


def _build_address(
    village_or_street: str,
    mandal_or_city: str,
    district: str,
    state: str,
    pincode: str,
) -> str:
    return f"{village_or_street}, {mandal_or_city}, {district}, {state} - {pincode}"


def _get_owned_farmer(farmer_id: int, db: Session, user: UserModel) -> FarmerModel:
    farmer = (
        db.query(FarmerModel)
        .filter(FarmerModel.id == farmer_id, FarmerModel.user_id == user.id)
        .first()
    )
    if not farmer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Farmer not found",
        )
    return farmer


def register_farmer(body: FarmerCreateSchema, db: Session, user: UserModel):
    # 1. Check if phone number is already registered
    existing_farmer = (
        db.query(FarmerModel)
        .filter(FarmerModel.phone_number == body.phone_number)
        .first()
    )
    if existing_farmer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Farmer with this phone number is already registered",
        )

    # 2. Build full address string and fetch coordinates from geolocation integration
    address = _build_address(
        body.village_or_street,
        body.mandal_or_city,
        body.district,
        body.state,
        body.pincode,
    )
    latitude, longitude = get_coordinates(address)

    # 3. Create FarmerModel following exact field order
    farmer = FarmerModel(
        farmer_name=body.farmer_name,
        gender=body.gender,
        phone_number=body.phone_number,
        language=body.language,
        village_or_street=body.village_or_street,
        mandal_or_city=body.mandal_or_city,
        district=body.district,
        state=body.state,
        pincode=body.pincode,
        latitude=latitude,
        longitude=longitude,
        user_id=user.id,
    )

    db.add(farmer)
    db.commit()
    db.refresh(farmer)
    return farmer


def get_all_farmers(db: Session, user: UserModel):
    farmers = (
        db.query(FarmerModel)
        .filter(FarmerModel.user_id == user.id)
        .order_by(FarmerModel.created_at.desc())
        .all()
    )
    return farmers


def get_farmer_by_id(farmer_id: int, db: Session, user: UserModel):
    return _get_owned_farmer(farmer_id, db, user)


def update_farmer(
    farmer_id: int,
    body: FarmerUpdateSchema,
    db: Session,
    user: UserModel,
):
    farmer = _get_owned_farmer(farmer_id, db, user)
    update_data = {
        key: value
        for key, value in body.model_dump(exclude_unset=True).items()
        if value is not None
    }

    if (
        "phone_number" in update_data
        and update_data["phone_number"] != farmer.phone_number
    ):
        existing_farmer = (
            db.query(FarmerModel)
            .filter(
                FarmerModel.phone_number == update_data["phone_number"],
                FarmerModel.id != farmer.id,
            )
            .first()
        )
        if existing_farmer:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Farmer with this phone number is already registered",
            )

    for field, value in update_data.items():
        setattr(farmer, field, value)

    address_changed = any(field in update_data for field in ADDRESS_FIELDS)
    coords_provided = "latitude" in update_data and "longitude" in update_data
    if address_changed and not coords_provided:
        address = _build_address(
            farmer.village_or_street,
            farmer.mandal_or_city,
            farmer.district,
            farmer.state,
            farmer.pincode,
        )
        farmer.latitude, farmer.longitude = get_coordinates(address)

    db.commit()
    db.refresh(farmer)
    return farmer


def delete_farmer(farmer_id: int, db: Session, user: UserModel):
    farmer = _get_owned_farmer(farmer_id, db, user)
    db.delete(farmer)
    db.commit()
    return {"message": "Farmer deleted successfully"}