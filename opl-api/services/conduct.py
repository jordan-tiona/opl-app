"""Strikes against players, and how often their scores have been disputed."""

from datetime import datetime

from sqlalchemy import or_
from sqlmodel import Session, func, select

from models import STRIKE_LIFETIME, Match, PlayerRecord, Strike, StrikeResponse


def give_strike(
    session: Session,
    player_id: int,
    reason: str,
    match_id: int | None = None,
    by_user_id: int | None = None,
) -> Strike:
    strike = Strike(
        player_id=player_id, match_id=match_id, reason=reason, given_by_user_id=by_user_id
    )
    session.add(strike)
    return strike


def strike_response(strike: Strike, now: datetime) -> StrikeResponse:
    return StrikeResponse(
        **strike.model_dump(),
        expires_at=strike.given_at + STRIKE_LIFETIME,
        active=strike.is_active(now),
    )


def player_record(session: Session, player_id: int) -> PlayerRecord:
    now = datetime.utcnow()
    theirs = (
        select(func.count())
        .select_from(Match)
        .where(
            or_(Match.player1_id == player_id, Match.player2_id == player_id),
            Match.deleted == False,  # noqa: E712
            Match.mismatched_at.is_not(None),
        )
    )
    strikes = session.exec(
        select(Strike).where(Strike.player_id == player_id).order_by(Strike.given_at.desc())
    ).all()
    return PlayerRecord(
        player_id=player_id,
        mismatches=session.exec(theirs.where(Match.disputed_at.is_(None))).one(),
        disputes=session.exec(theirs.where(Match.disputed_at.is_not(None))).one(),
        strikes=[strike_response(s, now) for s in strikes],
    )
