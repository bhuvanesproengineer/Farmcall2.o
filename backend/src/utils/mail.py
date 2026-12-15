from typing import List
from fastapi import HTTPException
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema, MessageType
from src.utils.settings import Settings, settings


def _build_mail_config() -> ConnectionConfig:
    """Build FastMail SMTP configuration from settings (reloading .env if cached values are empty)."""
    required_keys = ("MAIL_USERNAME", "MAIL_PASSWORD", "MAIL_FROM", "MAIL_SERVER")
    active_settings = settings
    if not all(getattr(active_settings, key) for key in required_keys):
        active_settings = Settings()

    missing = [key for key in required_keys if not getattr(active_settings, key)]
    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"Mail settings ({', '.join(missing)}) are not configured.",
        )

    return ConnectionConfig(
        MAIL_USERNAME=active_settings.MAIL_USERNAME,
        MAIL_PASSWORD=active_settings.MAIL_PASSWORD,
        MAIL_FROM=active_settings.MAIL_FROM,
        MAIL_PORT=active_settings.MAIL_PORT,
        MAIL_SERVER=active_settings.MAIL_SERVER,
        MAIL_FROM_NAME=active_settings.MAIL_FROM_NAME or active_settings.MAIL_FROM,
        MAIL_STARTTLS=True,
        MAIL_SSL_TLS=False,
        USE_CREDENTIALS=True,
        VALIDATE_CERTS=True,
    )


async def send_email(emails: List[str]):
    html = "<p>Hi, thanks for registering. Our team will connect with you soon.</p>"

    message = MessageSchema(
        subject="Registration confirmation",
        recipients=emails,
        body=html,
        subtype=MessageType.html,
    )

    fm = FastMail(_build_mail_config())
    await fm.send_message(message)
    return {"message": "email has been sent"}