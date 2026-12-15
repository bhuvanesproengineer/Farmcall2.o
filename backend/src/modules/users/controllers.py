from src.modules.users.models import UserModel
from fastapi import HTTPException, status,Request
from sqlalchemy.orm import Session
from pwdlib import PasswordHash
from jwt.exceptions import InvalidTokenError
from src.utils.settings import settings
from src.utils.mail import send_email
from datetime import datetime,timedelta
import jwt



password_hash = PasswordHash.recommended()


def get_hashed_password(password):
    return password_hash.hash(password)


def verify_password(plain_password, hashed_password):
    
    return password_hash.verify(plain_password, hashed_password)


async def register(body, db: Session):
    is_user_exist = db.query(UserModel).filter(
        UserModel.username == body.username
    ).first()

    if is_user_exist:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists"
        )

    is_email_exist = db.query(UserModel).filter(
        UserModel.email == body.email
    ).first()

    if is_email_exist:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already exists"
        )

    hashed_password = get_hashed_password(body.password)

    new_user = UserModel(
        name=body.name,
        username=body.username,
        hashed_password=hashed_password,
        email=body.email
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    ###send email confirmation
    res=await send_email([new_user.email])
    print(res)

    return new_user


def login_user(body, db: Session):

    user = db.query(UserModel).filter(
        UserModel.username == body.username
    ).first()
    print("User:", user)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Wrong username"
        )
    

    if not verify_password(
        body.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Wrong password"
        )
    exp_time=datetime.now()+timedelta(minutes=settings.EXP_TIME)
    token =jwt.encode({"_id":user.id,"exp":exp_time},settings.SECRET_KEY,settings.ALGORITHM)

    return {
        "token":token
    }