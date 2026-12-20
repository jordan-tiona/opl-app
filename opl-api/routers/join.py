from html import escape
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr, StringConstraints

from services.email_service import send_email
from services.recaptcha import verify_recaptcha

router = APIRouter(prefix="/join", tags=["join"])

ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class JoinRequest(BaseModel):
    name: ShortText
    email: EmailStr
    phone: ShortText
    recaptcha_token: str


@router.post("/")
async def submit_join_request(data: JoinRequest):
    if not await verify_recaptcha(data.recaptcha_token):
        raise HTTPException(status_code=400, detail="reCAPTCHA verification failed")

    body = f"""# New CSOPL Join Request

- **Name:** {escape(data.name)}
- **Google Email:** {escape(data.email)}
- **Phone:** {escape(data.phone)}
"""
    await send_email(["joincsopl@csopl.com"], "New Join Request - CSOPL", body)
    return {"message": "Your request has been submitted successfully."}
