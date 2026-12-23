import os
from datetime import UTC, datetime, timedelta

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from sqlmodel import Session

import config  # noqa: F401  (loads .env before the env reads below)
from models import Player, User
from services.database import get_session

GOOGLE_CLIENT_ID = os.environ.get("OPL_GOOGLE_CLIENT_ID", "")
# No default, even for development: the repo is public, so anyone could sign in as an admin with it
JWT_SECRET = os.environ.get("JWT_SECRET", "")
if not JWT_SECRET.strip():
    raise RuntimeError("JWT_SECRET isn't set. Make one with: openssl rand -base64 32")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_DAYS = 30  # Removing a player still cuts them off right away (see get_current_user)

ADMIN_EMAIL = "admin@csopl.com"
DEMO_MODE = os.environ.get("DEMO_MODE", "").lower() == "true"
DEMO_PLAYER_EMAIL = os.environ.get("DEMO_PLAYER_EMAIL", "demo@csopl.com")

security = HTTPBearer()


def verify_google_token(credential: str) -> dict:
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=500, detail="OPL_GOOGLE_CLIENT_ID not configured")
    try:
        idinfo = id_token.verify_oauth2_token(
            credential, google_requests.Request(), GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=5,
        )
        return idinfo
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid Google token: {e}") from e


def create_jwt(user: User) -> str:
    payload = {
        "user_id": user.user_id,
        "email": user.email,
        "is_admin": user.is_admin,
        "exp": datetime.now(UTC) + timedelta(days=JWT_EXPIRATION_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def is_removed(session: Session, user: User) -> bool:
    """Whether the login can no longer be used: only admins and active players can sign in.

    Removing a player, or clearing their email, keeps the login but cuts it off.
    """
    if user.is_admin:
        return False
    player = session.get(Player, user.player_id) if user.player_id else None
    return player is None or player.deleted


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    session: Session = Depends(get_session),
) -> User:
    try:
        payload = jwt.decode(
            credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM]
        )
        user_id = payload.get("user_id")
        email = payload.get("email") or ""
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token") from None

    user = session.get(User, user_id)
    if not user or is_removed(session, user):
        raise HTTPException(status_code=401, detail="User not found")
    # Giving a player another email keeps their login, but whoever has the old one loses it
    if email.lower() != user.email.lower():
        raise HTTPException(status_code=401, detail="Your email changed, so sign in again")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

