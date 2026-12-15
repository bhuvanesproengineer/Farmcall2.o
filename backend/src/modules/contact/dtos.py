from pydantic import BaseModel, EmailStr, Field


class ContactRequestSchema(BaseModel):
    """Payload submitted from the public Contact Us form."""

    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    subject: str = Field(..., min_length=1, max_length=200)
    message: str = Field(..., min_length=1, max_length=3000)


class ContactResponseSchema(BaseModel):
    """Response returned after forwarding a contact message via email."""

    status: str
    message: str
