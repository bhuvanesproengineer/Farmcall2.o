from typing import List

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from src.modules.auth.authentication import is_authenticated
from src.modules.users.models import UserModel
from src.utils.db import get_db
from src.modules.weather_alerts.dtos import (
    TestAlertRequest,
    VillageAlertRequest,
    WeatherCallHistoryResponseSchema,
    WeatherCallHistoryUpdateSchema,
)
from src.modules.weather_alerts import controllers

router = APIRouter(prefix="/weather-alerts", tags=["Weather Alerts"])




@router.post("/daily/test")
async def trigger_rain_test_alert(
    payload: TestAlertRequest,
    current_user: UserModel = Depends(is_authenticated),
):
    return await controllers.handle_rain_test_alert(payload)


@router.post("/daily/call-all")
async def trigger_rain_all_farmers_alert(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return await controllers.handle_rain_all_farmers_alert(db)


@router.post("/daily/call-by-village")
async def trigger_rain_village_alert(
    payload: VillageAlertRequest,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return await controllers.handle_rain_village_alert(payload, db)



@router.post("/weekly/test")
async def trigger_weekly_test_alert(
    payload: TestAlertRequest,
    current_user: UserModel = Depends(is_authenticated),
):
    return await controllers.handle_weekly_test_alert(payload)


@router.post("/weekly/call-all")
async def trigger_weekly_all_farmers_alert(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return await controllers.handle_weekly_all_farmers_alert(db)


@router.post("/weekly/call-by-village")
async def trigger_weekly_village_alert(
    payload: VillageAlertRequest,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return await controllers.handle_weekly_village_alert(payload, db)


@router.post("/webhook/call-status")
async def twilio_call_status_webhook(
    request: Request,
    db: Session = Depends(get_db),
):
    return await controllers.handle_twilio_call_status_webhook(request, db)


@router.get(
    "/call-history",
    status_code=status.HTTP_200_OK,
    response_model=List[WeatherCallHistoryResponseSchema],
)
def get_weather_call_history(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.handle_get_weather_call_history(db)


@router.put(
    "/call-history/{history_id}",
    status_code=status.HTTP_200_OK,
    response_model=WeatherCallHistoryResponseSchema,
)
def update_weather_call_history(
    history_id: int,
    payload: WeatherCallHistoryUpdateSchema,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.handle_update_weather_call_history(history_id, payload, db)


@router.delete("/call-history", status_code=status.HTTP_200_OK)
def clear_weather_call_history(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(is_authenticated),
):
    return controllers.handle_clear_weather_call_history(db)