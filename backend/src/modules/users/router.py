from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.modules.users import controllers
from src.modules.users.dtos import LoginSchema, UserResponseSchema, UserSchema
from src.utils.db import get_db

user_router = APIRouter(prefix="/user")


@user_router.post(
    "/register",
    response_model=UserResponseSchema,
    status_code=status.HTTP_201_CREATED,
)
async def register_user(body: UserSchema, db: Session = Depends(get_db)):
    return await controllers.register(body, db)


@user_router.post("/login", status_code=status.HTTP_200_OK)
def login_user(body: LoginSchema, db: Session = Depends(get_db)):
    return controllers.login_user(body, db)