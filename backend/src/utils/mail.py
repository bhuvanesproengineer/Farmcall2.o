import html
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

    use_ssl_tls = active_settings.MAIL_PORT == 465
    return ConnectionConfig(
        MAIL_USERNAME=active_settings.MAIL_USERNAME,
        MAIL_PASSWORD=active_settings.MAIL_PASSWORD,
        MAIL_FROM=active_settings.MAIL_FROM,
        MAIL_PORT=active_settings.MAIL_PORT,
        MAIL_SERVER=active_settings.MAIL_SERVER,
        MAIL_FROM_NAME=active_settings.MAIL_FROM_NAME or active_settings.MAIL_FROM,
        MAIL_STARTTLS=not use_ssl_tls,
        MAIL_SSL_TLS=use_ssl_tls,
        USE_CREDENTIALS=True,
        VALIDATE_CERTS=True,
    )


async def send_email(emails: List[str]):
    html_body = "<p>Hi, thanks for registering. Our team will connect with you soon.</p>"

    message = MessageSchema(
        subject="Registration confirmation",
        recipients=emails,
        body=html_body,
        subtype=MessageType.html,
    )

    fm = FastMail(_build_mail_config())
    await fm.send_message(message)
    return {"message": "email has been sent"}


async def send_contact_email(
    name: str,
    sender_email: str,
    subject: str,
    message: str,
):
    """Forward a Contact Us submission to the configured Farmcall support inbox."""
    config = _build_mail_config()
    safe_name = html.escape(name.strip())
    safe_email = html.escape(sender_email.strip())
    safe_subject = html.escape(subject.strip())
    safe_message = html.escape(message.strip()).replace("\n", "<br>")

    html_body = (
        f"<h3>New Contact Message from FarmCall</h3>"
        f"<p><strong>Name:</strong> {safe_name}</p>"
        f"<p><strong>Email:</strong> {safe_email}</p>"
        f"<p><strong>Subject:</strong> {safe_subject}</p>"
        f"<hr />"
        f"<p>{safe_message}</p>"
    )

    email_schema = MessageSchema(
        subject=f"[FarmCall Contact] {subject.strip()}",
        recipients=[config.MAIL_FROM],
        reply_to=[sender_email.strip()],
        body=html_body,
        subtype=MessageType.html,
    )

    fm = FastMail(config)
    await fm.send_message(email_schema)
    return {"message": "Contact email sent successfully"}