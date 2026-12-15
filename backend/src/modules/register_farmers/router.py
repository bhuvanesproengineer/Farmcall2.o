from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.modules.auth.authentication import is_authenticated
from src.modules.register_farmers import controllers
from src.modules.register_farmers.dtos import (
    FarmerCreateSchema,
    FarmerResponseSchema,
    FarmerUpdateSchema,
)
from src.modules.users.models import UserModel
from src.utils.db import get_db

register_farmer_router = APIRouter(prefix="/farmers", tags=["Farmers"])


@register_farmer_router.post(
    "/register_farmer",
    status_code=status.HTTP_201_CREATED,
)
def register_farmer(
    body: FarmerCreateSchema,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.register_farmer(body, db, current_user)


@register_farmer_router.get(
    "/",
    status_code=status.HTTP_200_OK,
    response_model=List[FarmerResponseSchema],
)
def get_all_farmers(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.get_all_farmers(db, current_user)


@register_farmer_router.get(
    "/{farmer_id}",
    status_code=status.HTTP_200_OK,
    response_model=FarmerResponseSchema,
)
def get_farmer_by_id(
    farmer_id: int,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.get_farmer_by_id(farmer_id, db, current_user)


@register_farmer_router.put(
    "/{farmer_id}",
    status_code=status.HTTP_200_OK,
    response_model=FarmerResponseSchema,
)
def update_farmer(
    farmer_id: int,
    body: FarmerUpdateSchema,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.update_farmer(farmer_id, body, db, current_user)


@register_farmer_router.delete(
    "/{farmer_id}",
    status_code=status.HTTP_200_OK,
)
def delete_farmer(
    farmer_id: int,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.delete_farmer(farmer_id, db, current_user)
