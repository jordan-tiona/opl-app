import jwt
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from models import Player
from services.database import get_session
from services.email_preferences import SETTINGS, EmailKind, read_token

router = APIRouter(prefix='/unsubscribe')


class EmailPreference(BaseModel):
    kind: EmailKind
    subscribed: bool


class EmailPreferenceUpdate(BaseModel):
    token: str
    subscribed: bool = False


def _get_player(token: str, session: Session) -> tuple[Player, EmailKind]:
    """No sign-in needed: the token from the email says whose setting it is."""
    try:
        player_id, kind = read_token(token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=400, detail="This link isn't valid") from None
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail='This player is no longer in the league')
    return player, kind


@router.get('/', response_model=EmailPreference)
def get_preference(token: str, session: Session = Depends(get_session)):
    """Only reads, because mail scanners open the links in emails."""
    player, kind = _get_player(token, session)
    return EmailPreference(kind=kind, subscribed=getattr(player, SETTINGS[kind]))


@router.post('/', response_model=EmailPreference)
def set_preference(data: EmailPreferenceUpdate, session: Session = Depends(get_session)):
    player, kind = _get_player(data.token, session)
    setattr(player, SETTINGS[kind], data.subscribed)
    session.add(player)
    session.commit()
    return EmailPreference(kind=kind, subscribed=data.subscribed)
