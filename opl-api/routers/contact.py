from html import escape

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from sqlmodel import Session

from models import Player, User
from services.auth import get_current_user
from services.database import get_session
from services.email_service import send_html_email
from services.recaptcha import verify_recaptcha

router = APIRouter(prefix="/contact", tags=["contact"])

VALID_REASONS = {"Bug Report", "Issue with My Account", "Issue Concerning CSOPL", "General Question", "Other"}


class ContactRequest(BaseModel):
    reason: str
    message: str
    recaptcha_token: str

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, v: str) -> str:
        if v not in VALID_REASONS:
            raise ValueError(f"Invalid reason: {v}")
        return v

    @field_validator("message")
    @classmethod
    def validate_message(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Message cannot be empty")
        return v


@router.post("/")
async def submit_contact(
    data: ContactRequest,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    if not await verify_recaptcha(data.recaptcha_token):
        raise HTTPException(status_code=400, detail="reCAPTCHA verification failed")

    player = session.get(Player, user.player_id) if user.player_id else None
    name = f"{player.first_name} {player.last_name}" if player else user.name or "Unknown"
    # Built as HTML, not markdown, so nothing in the message can become a link or image.
    html = f"""<h1>New Contact Form Submission</h1>
<p><strong>From:</strong> {escape(name)} ({escape(user.email)})<br>
<strong>Reason:</strong> {escape(data.reason)}</p>
<p>{escape(data.message.strip()).replace(chr(10), '<br>')}</p>"""
    await send_html_email(["support@csopl.com"], f"Contact Form - {data.reason}", html)
    return {"message": "Your message has been sent successfully."}
