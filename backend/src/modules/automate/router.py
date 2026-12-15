from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.modules.auth.authentication import is_authenticated
from src.modules.automate.controller import (
    handle_automatic_daily,
    handle_automatic_weekly,
    handle_get_automate_status,
)
from src.modules.automate.dtos import (
    AutomateStatusResponse,
    DailyScheduleRequest,
    ScheduleResponse,
    WeeklyScheduleRequest,
)
from src.modules.users.models import UserModel
from src.utils.db import get_db

router = APIRouter(
    prefix="/automate",
    tags=["Automate"],
    dependencies=[Depends(is_authenticated)],
)


@router.get("/status", response_model=AutomateStatusResponse)
def get_automate_status(
    db: Session = Depends(get_db),
    user: UserModel = Depends(is_authenticated),
):
    """Fetch persisted daily and weekly automation schedules."""
    return handle_get_automate_status(db)


@router.post("/daily", response_model=ScheduleResponse)
async def schedule_automatic_daily(
    payload: DailyScheduleRequest,
    db: Session = Depends(get_db),
    user: UserModel = Depends(is_authenticated),
):
    """Configure automatic daily weather alert calls for all registered farmers."""
    return await handle_automatic_daily(payload, db)


@router.post("/weekly", response_model=ScheduleResponse)
async def schedule_automatic_weekly(
    payload: WeeklyScheduleRequest,
    db: Session = Depends(get_db),
    user: UserModel = Depends(is_authenticated),
):
    """Configure automatic weekly weather alert calls for all registered farmers."""
    return await handle_automatic_weekly(payload, db)
