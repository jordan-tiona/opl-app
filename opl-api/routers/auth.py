from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, func, select

from models import User
from services.auth import (
    ADMIN_EMAIL,
    DEMO_MODE,
    DEMO_PLAYER_EMAIL,
    create_jwt,
    get_current_user,
    is_removed,
    verify_google_token,
)
from services.database import get_session

router = APIRouter(prefix="/auth")


class LoginRequest(BaseModel):
    credential: str


class DemoLoginRequest(BaseModel):
    role: Literal["admin", "player"]


class LoginResponse(BaseModel):
    token: str
    user: User


@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest, session: Session = Depends(get_session)):
    idinfo = verify_google_token(request.credential)
    email = idinfo["email"].lower()

    user = session.exec(select(User).where(func.lower(User.email) == email)).first()

    if (not user and email != ADMIN_EMAIL) or (user and is_removed(session, user)):
        raise HTTPException(status_code=403, detail=(
                "We couldn't find a CSOPL account for that Google account. Make sure you chose "
                "the one you signed up with, or text (719) 822-1937 for help."
            ),)

    if not user:
        # Auto-create admin user on first login
        user = User(
            email=email,
            is_admin=True,
            google_id=idinfo["sub"],
            name=idinfo.get("name"),
            picture=idinfo.get("picture"),
        )
        session.add(user)
    else:
        # Link/update Google info
        user.google_id = idinfo["sub"]
        if idinfo.get("name"):
            user.name = idinfo["name"]
        if idinfo.get("picture"):
            user.picture = idinfo["picture"]

    session.commit()
    session.refresh(user)

    token = create_jwt(user)
    return LoginResponse(token=token, user=user)


@router.post("/demo-login", response_model=LoginResponse)
def demo_login(request: DemoLoginRequest, session: Session = Depends(get_session)):
    if not DEMO_MODE:
        raise HTTPException(status_code=404, detail="Not found")

    if request.role == "admin":
        user = session.exec(select(User).where(User.email == ADMIN_EMAIL)).first()
    else:
        user = session.exec(
            select(User).where(User.email == DEMO_PLAYER_EMAIL)
        ).first()

    if not user:
        raise HTTPException(status_code=404, detail=f"Demo {request.role} user not found")

    token = create_jwt(user)
    return LoginResponse(token=token, user=user)


@router.get("/me", response_model=User)
def get_me(user: User = Depends(get_current_user)):
    return user


@router.post("/accept-rules", response_model=User)
def accept_rules(
    user: User = Depends(get_current_user), session: Session = Depends(get_session)
):
    """Record that the user agreed to the league rules, as of now."""
    user.rules_accepted_at = datetime.utcnow()
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
