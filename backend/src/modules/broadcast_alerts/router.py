from typing import List

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from src.modules.auth.authentication import is_authenticated
from src.modules.broadcast_alerts import controller
from src.modules.broadcast_alerts.dtos import (
    BroadcastAllRequest,
    BroadcastCallHistoryResponseSchema,
    BroadcastCallHistoryUpdateSchema,
    BroadcastTestRequest,
    BroadcastVillageRequest,
)
from src.modules.users.models import UserModel
from src.utils.db import get_db

router = APIRouter(prefix="/broadcast-alerts", tags=["Broadcast Alerts"])


@router.post("/test")
async def trigger_broadcast_test_alert(
    payload: BroadcastTestRequest,
    current_user: UserModel = Depends(is_authenticated),
):
    return await controller.handle_broadcast_test_alert(payload)


@router.post("/call-all")
async def trigger_broadcast_all_farmers_alert(
    payload: BroadcastAllRequest,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return await controller.handle_broadcast_all_farmers_alert(payload, db)


@router.post("/call-by-village")
async def trigger_broadcast_village_alert(
    payload: BroadcastVillageRequest,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return await controller.handle_broadcast_village_alert(payload, db)


@router.post("/webhook/call-status")
async def broadcast_call_status_webhook(
    request: Request,
    db: Session = Depends(get_db),
):
    return await controller.handle_broadcast_call_status_webhook(request, db)


@router.get(
    "/call-history",
    status_code=status.HTTP_200_OK,
    response_model=List[BroadcastCallHistoryResponseSchema],
)
def get_broadcast_call_history(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controller.handle_get_broadcast_call_history(db)


@router.put(
    "/call-history/{history_id}",
    status_code=status.HTTP_200_OK,
    response_model=BroadcastCallHistoryResponseSchema,
)
def update_broadcast_call_history(
    history_id: int,
    payload: BroadcastCallHistoryUpdateSchema,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controller.handle_update_broadcast_call_history(history_id, payload, db)


@router.delete("/call-history", status_code=status.HTTP_200_OK)
def clear_broadcast_call_history(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controller.handle_clear_broadcast_call_history(db)
