from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import AfterValidator, BaseModel, EmailStr, StringConstraints
from pydantic_core import PydanticCustomError

from services.email_service import send_email
from services.plain_text import looks_like_a_link, plain
from services.recaptcha import verify_recaptcha

router = APIRouter(prefix="/join", tags=["join"])


def _refuse_links(value: str) -> str:
    if looks_like_a_link(value):
        raise PydanticCustomError(
            "link",
            "Names and phone numbers can't include web addresses. "
            "In a name like St. John, add a space after the period.",
        )
    return value


ShortText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100),
    AfterValidator(_refuse_links),
]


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

- **Name:** {plain(data.name)}
- **Google Email:** {plain(data.email)}
- **Phone:** {plain(data.phone)}
"""
    await send_email(["joincsopl@csopl.com"], "New Join Request - CSOPL", body)
    return {"message": "Your request has been submitted successfully."}
