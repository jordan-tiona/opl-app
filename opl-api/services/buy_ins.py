"""The buy-in new players pay: what it costs, who owes it, and which dues it covers.

A player pays two matches' dues with their first session, and not again for later ones. That
covers their last two matches of the session that need dues, so byes don't use it up. What's left
when they quit, or when one of those matches isn't played, goes into the prize pool.
"""

from datetime import datetime

from sqlalchemy import or_
from sqlmodel import Session, func, select

from models import (
    BuyIn,
    Division,
    DivisionPlayer,
    Match,
    Payment,
    SessionDivision,
)
from models import Session as LeagueSession
from services.conduct import has_forfeited
from services.scoring import league_now, match_week_bounds

MATCHES_COVERED = 2
# The payment method of dues that a buy-in covered
BUY_IN_METHOD = 'buy_in'


def buy_in_amount(league_session: LeagueSession) -> int:
    return league_session.dues * MATCHES_COVERED


def _player_matches(session: Session, session_id: int, player_id: int) -> list[Match]:
    return session.exec(
        select(Match).where(
            Match.session_id == session_id,
            Match.deleted == False,  # noqa: E712
            or_(Match.player1_id == player_id, Match.player2_id == player_id),
        )
    ).all()


def _matches_needing_dues(session: Session, session_id: int, player_id: int) -> list[Match]:
    """The player's matches that they still have to pay for, or will once they're played."""
    now = league_now()
    paid = set(
        session.exec(
            select(Payment.match_id)
            .join(Match, Match.match_id == Payment.match_id)
            .where(Match.session_id == session_id, Payment.player_id == player_id)
        )
    )
    return [
        m
        for m in _player_matches(session, session_id, player_id)
        if not (m.is_bye or m.completed or m.incompleted or m.match_id in paid)
        # Without a score by the end of its week, it can't be played anymore
        and (m.score_status is not None or now <= match_week_bounds(m.scheduled_date)[1])
    ]


def use_buy_ins(session: Session, match: Match) -> None:
    """Pay the dues for a match with a confirmed score from its players' buy-ins, for each who has
    it as one of their last two."""
    if match.session_id is None or match.is_bye:
        return
    for player_id in sorted((match.player1_id, match.player2_id)):
        # Locked, so that two matches at once can't both use the last of it
        buy_in = session.exec(
            select(BuyIn)
            .where(
                BuyIn.session_id == match.session_id,
                BuyIn.player_id == player_id,
                BuyIn.status == 'confirmed',
            )
            .with_for_update()
        ).first()
        if not buy_in:
            continue
        used = session.exec(
            select(func.count())
            .select_from(Payment)
            .join(Match, Match.match_id == Payment.match_id)
            .where(
                Match.session_id == match.session_id,
                Payment.player_id == player_id,
                Payment.payment_method == BUY_IN_METHOD,
            )
        ).one()
        need_dues = _matches_needing_dues(session, match.session_id, player_id)
        # Not there if they already paid for it another way
        if match.match_id not in {m.match_id for m in need_dues}:
            continue
        position = (match.scheduled_date, match.match_id)
        later = sum((m.scheduled_date, m.match_id) > position for m in need_dues)
        if later < MATCHES_COVERED - used:
            session.add(
                Payment(
                    match_id=match.match_id,
                    player_id=player_id,
                    amount=buy_in.amount / MATCHES_COVERED,
                    payment_method=BUY_IN_METHOD,
                    admin_confirmed_at=datetime.utcnow(),
                    status='confirmed',
                )
            )
            session.flush()


def bought_in_before(session: Session, session_id: int) -> set[int]:
    """The players who joined with another session, so they don't pay for this one."""
    return set(
        session.exec(
            select(BuyIn.player_id).where(
                BuyIn.session_id != session_id, BuyIn.status == 'confirmed'
            )
        )
    )


def session_to_buy_into(session: Session, player_id: int) -> LeagueSession | None:
    """The session a new player pays their buy-in for, whether or not they've paid it yet.

    It's the one their division plays in. A player who isn't in a division yet can pay for the
    next session to be scheduled.
    """
    sessions = session.exec(
        select(LeagueSession)
        .where(
            LeagueSession.active,
            LeagueSession.deleted == False,  # noqa: E712
            LeagueSession.dues > 0,
        )
        .order_by(LeagueSession.session_id)
    ).all()
    divisions = set(
        session.exec(
            select(DivisionPlayer.division_id)
            .join(Division, Division.division_id == DivisionPlayer.division_id)
            .where(
                DivisionPlayer.player_id == player_id,
                Division.active,
                Division.deleted == False,  # noqa: E712
            )
        )
    )
    for league_session in sessions:
        session_id = league_session.session_id
        if has_forfeited(session, player_id, session_id):
            continue
        if player_id in bought_in_before(session, session_id):
            continue
        if divisions:
            playing = session.exec(
                select(SessionDivision).where(
                    SessionDivision.session_id == session_id,
                    SessionDivision.division_id.in_(divisions),
                )
            ).first()
            if not playing:
                continue
        elif is_scheduled(session, session_id):
            continue
        return league_session
    return None


def is_scheduled(session: Session, session_id: int) -> bool:
    return (
        session.exec(
            select(Match.match_id).where(
                Match.session_id == session_id,
                Match.deleted == False,  # noqa: E712
            )
        ).first()
        is not None
    )


def can_still_buy_in(session: Session, session_id: int, player_id: int) -> bool:
    """Whether the player has enough matches left for a buy-in to cover. One without a schedule
    does."""
    return (
        not _player_matches(session, session_id, player_id)
        or len(_matches_needing_dues(session, session_id, player_id)) >= MATCHES_COVERED
    )
