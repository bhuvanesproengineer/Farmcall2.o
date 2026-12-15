from fastapi import HTTPException, status

from src.modules.contact.dtos import ContactRequestSchema, ContactResponseSchema
from src.utils.mail import send_contact_email


async def handle_send_contact_message(
    payload: ContactRequestSchema,
) -> ContactResponseSchema:
    """Validate contact form fields and send email via FastMail."""
    name = payload.name.strip()
    subject = payload.subject.strip()
    message = payload.message.strip()
    if not name or not subject or not message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name, subject, and message cannot be blank.",
        )

    try:
        await send_contact_email(
            name=name,
            sender_email=str(payload.email),
            subject=subject,
            message=message,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send contact email: {exc}",
        ) from exc

    return ContactResponseSchema(
        status="SENT",
        message="Message sent successfully. Thank you for contacting FarmCall.",
    )
