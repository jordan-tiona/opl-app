from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from models import Strike, StrikeResponse, User
from services.auth import require_admin
from services.conduct import remove_strike as take_back
from services.conduct import strike_response
from services.database import get_session

router = APIRouter(prefix='/strikes')


@router.delete('/{strike_id}/', response_model=StrikeResponse)
def remove_strike(
    strike_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Take a strike back. It stays on the player's record, marked as removed."""
    strike = session.get(Strike, strike_id)
    if not strike:
        raise HTTPException(status_code=404, detail='Strike not found')
    if strike.removed_at is None:
        # If it led to a forfeit in a session that's still going, they're back in it
        take_back(session, strike)
        session.commit()
        session.refresh(strike)
    return strike_response(strike, datetime.utcnow())
