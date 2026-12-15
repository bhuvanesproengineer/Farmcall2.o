import html
from typing import List, Optional

import httpx
from fastapi import HTTPException
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema, MessageType
from src.utils.settings import Settings, settings

RESEND_EMAILS_URL = "https://api.resend.com/emails"
SMTP_TIMEOUT_SECONDS = 10


def _get_active_settings() -> Settings:
    """Return settings, reloading .env if cached mail fields are empty."""
    active_settings = settings
    if not active_settings.RESEND_API_KEY and not all(
        getattr(active_settings, key)
        for key in ("MAIL_USERNAME", "MAIL_PASSWORD", "MAIL_FROM", "MAIL_SERVER")
    ):
        active_settings = Settings()
    return active_settings


def _build_mail_config(active_settings: Optional[Settings] = None) -> ConnectionConfig:
    """Build FastMail SMTP configuration with a short timeout to avoid proxy hangs."""
    cfg_settings = active_settings or _get_active_settings()
    required_keys = ("MAIL_USERNAME", "MAIL_PASSWORD", "MAIL_FROM", "MAIL_SERVER")
    missing = [key for key in required_keys if not getattr(cfg_settings, key)]
    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"Mail settings ({', '.join(missing)}) are not configured.",
        )

    use_ssl_tls = cfg_settings.MAIL_PORT == 465
    return ConnectionConfig(
        MAIL_USERNAME=cfg_settings.MAIL_USERNAME,
        MAIL_PASSWORD=cfg_settings.MAIL_PASSWORD,
        MAIL_FROM=cfg_settings.MAIL_FROM,
        MAIL_PORT=cfg_settings.MAIL_PORT,
        MAIL_SERVER=cfg_settings.MAIL_SERVER,
        MAIL_FROM_NAME=cfg_settings.MAIL_FROM_NAME or cfg_settings.MAIL_FROM,
        MAIL_STARTTLS=not use_ssl_tls,
        MAIL_SSL_TLS=use_ssl_tls,
        USE_CREDENTIALS=True,
        VALIDATE_CERTS=True,
        TIMEOUT=SMTP_TIMEOUT_SECONDS,
    )


async def _send_via_resend(
    *,
    api_key: str,
    from_addr: str,
    to_addrs: List[str],
    subject: str,
    html_body: str,
    reply_to: Optional[str] = None,
) -> None:
    """Send email over HTTPS (port 443) via Resend when RESEND_API_KEY is configured."""
    payload = {
        "from": from_addr,
        "to": to_addrs,
        "subject": subject,
        "html": html_body,
    }
    if reply_to:
        payload["reply_to"] = reply_to

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            RESEND_EMAILS_URL,
            json=payload,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
        )
    if resp.status_code >= 400:
        raise HTTPException(
            status_code=502,
            detail=f"Resend email API failed ({resp.status_code}): {resp.text}",
        )


async def send_email(emails: List[str]):
    active_settings = _get_active_settings()
    html_body = "<p>Hi, thanks for registering. Our team will connect with you soon.</p>"

    if active_settings.RESEND_API_KEY:
        from_email = active_settings.MAIL_FROM or "onboarding@resend.dev"
        from_name = active_settings.MAIL_FROM_NAME or "FarmCall"
        await _send_via_resend(
            api_key=active_settings.RESEND_API_KEY,
            from_addr=f"{from_name} <{from_email}>",
            to_addrs=emails,
            subject="Registration confirmation",
            html_body=html_body,
        )
        return {"message": "email has been sent"}

    message = MessageSchema(
        subject="Registration confirmation",
        recipients=emails,
        body=html_body,
        subtype=MessageType.html,
    )

    fm = FastMail(_build_mail_config(active_settings))
    await fm.send_message(message)
    return {"message": "email has been sent"}


async def send_contact_email(
    name: str,
    sender_email: str,
    subject: str,
    message: str,
):
    """Forward a Contact Us submission to the configured Farmcall support inbox."""
    active_settings = _get_active_settings()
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
    email_subject = f"[FarmCall Contact] {subject.strip()}"

    if active_settings.RESEND_API_KEY:
        target_inbox = active_settings.MAIL_FROM or active_settings.MAIL_USERNAME
        if not target_inbox:
            raise HTTPException(
                status_code=500,
                detail="MAIL_FROM must be set to receive Contact Us messages.",
            )
        from_name = active_settings.MAIL_FROM_NAME or "FarmCall"
        await _send_via_resend(
            api_key=active_settings.RESEND_API_KEY,
            from_addr=f"{from_name} <{active_settings.MAIL_FROM or 'onboarding@resend.dev'}>",
            to_addrs=[target_inbox],
            subject=email_subject,
            html_body=html_body,
            reply_to=sender_email.strip(),
        )
        return {"message": "Contact email sent successfully"}

    config = _build_mail_config(active_settings)
    email_schema = MessageSchema(
        subject=email_subject,
        recipients=[config.MAIL_FROM],
        reply_to=[sender_email.strip()],
        body=html_body,
        subtype=MessageType.html,
    )

    fm = FastMail(config)
    await fm.send_message(email_schema)
    return {"message": "Contact email sent successfully"}
