from fastapi import APIRouter, status

from src.modules.contact.controller import handle_send_contact_message
from src.modules.contact.dtos import ContactRequestSchema, ContactResponseSchema

router = APIRouter(prefix="/api", tags=["Contact"])


@router.post(
    "/contact",
    status_code=status.HTTP_200_OK,
    response_model=ContactResponseSchema,
)
async def submit_contact_message(payload: ContactRequestSchema):
    """Receive a Contact Us form submission and email it to FarmCall support."""
    return await handle_send_contact_message(payload)
