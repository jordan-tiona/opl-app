"""The buy-in new players pay: what it costs, who owes it, and which dues it covers.

A player pays two matches' dues with their first session, and not again for later ones. That
covers their last two matches of the session that need dues, so byes don't use it up. What's left
when they quit, or when one of those matches isn't played, goes into the prize pool.

They can pay before there's a session or a division for them, so the admin knows who's playing
before making those. The buy-in then has no session until they're scheduled in one.

Someone who pays for one session and ends up playing their first in another doesn't pay again. The
buy-in moves there with them.

An admin can waive it. Then there's nothing to cover any dues, so the player pays for every match.
"""

from datetime import datetime

from sqlalchemy import or_
from sqlmodel import Session, func, select

from models import (
    BuyIn,
    Division,
    DivisionPlayer,
    Forfeit,
    Match,
    Payment,
    Player,
    SessionDivision,
)
from models import Session as LeagueSession
from services.conduct import has_forfeited
from services.scoring import league_now, match_week_bounds

MATCHES_COVERED = 2
# The payment method of dues that a buy-in covered
BUY_IN_METHOD = 'buy_in'
# What a match costs when there's no session yet to say
USUAL_DUES = 10
# The player doesn't owe a buy-in anymore, whether or not they paid one
SETTLED = ('confirmed', 'waived')


def buy_in_amount(league_session: LeagueSession | None) -> int:
    dues = league_session.dues if league_session else USUAL_DUES
    return dues * MATCHES_COVERED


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


def _buy_in_to_use(session: Session, session_id: int, player_id: int) -> BuyIn | None:
    """The player's confirmed buy-in for the session, or one they haven't got to use yet, which
    moves to this one."""
    # Locked, so that two matches at once can't both use the last of it
    buy_in = find_buy_in(session, player_id, session_id, lock=True)
    if not buy_in or buy_in.status != 'confirmed':
        return None
    _move_to_session(session, buy_in, session_id)
    return buy_in


def find_buy_in(
    session: Session, player_id: int, session_id: int | None, lock: bool = False
) -> BuyIn | None:
    """The player's buy-in for the session, or one they haven't got to use yet, because it counts
    for the first session they play in. Without a session, only the second kind."""
    query = select(BuyIn).where(BuyIn.player_id == player_id).order_by(BuyIn.buy_in_id)
    buy_ins = session.exec(query.with_for_update() if lock else query).all()
    settled_first = sorted(
        buy_ins, key=lambda b: (b.status not in SETTLED, b.session_id != session_id)
    )
    return next(
        (
            b
            for b in settled_first
            if (session_id is not None and b.session_id == session_id)
            or never_played_for(session, b)
        ),
        None,
    )


def _move_to_session(session: Session, buy_in: BuyIn, session_id: int) -> None:
    if buy_in.session_id == session_id:
        return
    # A player has one for each session. They don't owe a second one, so a report of it goes.
    reported = session.exec(
        select(BuyIn).where(BuyIn.session_id == session_id, BuyIn.player_id == buy_in.player_id)
    ).first()
    if reported:
        session.delete(reported)
        session.flush()
    buy_in.session_id = session_id
    session.add(buy_in)
    session.flush()


def tie_to_session(session: Session, session_id: int, player_ids: set[int]) -> None:
    """Players who now have matches in the session have joined with it, so that's what their
    buy-in is for, even if they quit before using any."""
    league_session = session.get(LeagueSession, session_id)
    if not league_session or league_session.dues == 0:
        return
    for player_id in sorted(player_ids):
        buy_in = find_buy_in(session, player_id, session_id, lock=True)
        if buy_in:
            _move_to_session(session, buy_in, session_id)


def never_played_for(session: Session, buy_in: BuyIn) -> bool:
    """Whether the buy-in is still for the first session the player gets matches in. It is if they
    had none in the session they paid for, or it was deleted, before any of it was used. If they
    quit it, the buy-in went into the prize pool."""
    session_id, player_id = buy_in.session_id, buy_in.player_id
    if session_id is None:
        return True
    if has_forfeited(session, player_id, session_id) or _times_used(session, session_id, player_id):
        return False
    if session.get(LeagueSession, session_id).deleted:
        return True
    return not has_matches(session, session_id, player_id)


def has_matches(session: Session, session_id: int, player_id: int) -> bool:
    """Whether the player has been given any matches in the session."""
    match = session.exec(
        select(Match.match_id).where(
            Match.session_id == session_id,
            Match.deleted == False,  # noqa: E712
            or_(
                Match.player1_id == player_id,
                Match.player2_id == player_id,
                # One they missed is only under their opponent's name now
                Match.forfeited_by_player_id == player_id,
            ),
        )
    ).first()
    return match is not None


def _times_used(session: Session, session_id: int, player_id: int) -> int:
    return session.exec(
        select(func.count())
        .select_from(Payment)
        .join(Match, Match.match_id == Payment.match_id)
        .where(
            Match.session_id == session_id,
            Payment.player_id == player_id,
            Payment.payment_method == BUY_IN_METHOD,
        )
    ).one()


def use_buy_ins(session: Session, match: Match) -> None:
    """Pay the dues for a match with a confirmed score from its players' buy-ins, for each who has
    it as one of their last two."""
    if match.session_id is None or match.is_bye:
        return
    for player_id in sorted((match.player1_id, match.player2_id)):
        buy_in = _buy_in_to_use(session, match.session_id, player_id)
        if not buy_in:
            continue
        used = _times_used(session, match.session_id, player_id)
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


def bought_in(session: Session, session_id: int) -> set[int]:
    """The players who don't owe a buy-in for this session, because they've paid one or it was
    waived."""
    here = select(BuyIn.player_id).where(
        BuyIn.session_id == session_id, BuyIn.status.in_(SETTLED)
    )
    return set(session.exec(here)) | bought_in_before(session, session_id)


def bought_in_before(session: Session, session_id: int | None) -> set[int]:
    """The players who paid with another session, or before there was one, so they don't pay for
    this one. The same goes for a waived one."""
    return set(
        session.exec(
            select(BuyIn.player_id).where(
                or_(BuyIn.session_id.is_(None), BuyIn.session_id != session_id),
                BuyIn.status.in_(SETTLED),
            )
        )
    )


def players_without_session(session: Session, player_id: int | None = None) -> list[Player]:
    """The new players who aren't in a session: no active one has their division, or matches of
    theirs, or was quit by them. They can already pay. Someone who got through a session without a
    buy-in still owes one, so they count as new. Can be narrowed down to one player."""
    active = select(LeagueSession.session_id).where(
        LeagueSession.active,
        LeagueSession.deleted == False,  # noqa: E712
    )
    in_session = (
        select(DivisionPlayer.player_id)
        .join(Division, Division.division_id == DivisionPlayer.division_id)
        .join(SessionDivision, SessionDivision.division_id == Division.division_id)
        .where(
            Division.active,
            Division.deleted == False,  # noqa: E712
            SessionDivision.session_id.in_(active),
        )
    )
    has_match = (
        select(Match.match_id)
        .where(
            Match.session_id.in_(active),
            Match.deleted == False,  # noqa: E712
            or_(
                Match.player1_id == Player.player_id,
                Match.player2_id == Player.player_id,
                Match.forfeited_by_player_id == Player.player_id,
            ),
        )
        .exists()
    )
    has_quit = (
        select(Forfeit.player_id)
        .where(
            Forfeit.session_id.in_(active),
            Forfeit.player_id == Player.player_id,
            Forfeit.reversed_at.is_(None),
        )
        .exists()
    )
    query = select(Player).where(
        Player.deleted == False,  # noqa: E712
        Player.player_id.not_in(in_session),
        ~has_match,
        ~has_quit,
    )
    if player_id is not None:
        query = query.where(Player.player_id == player_id)
    players = session.exec(
        query.order_by(Player.first_name, Player.last_name, Player.player_id)
    ).all()
    settled = bought_in_before(session, None)

    def is_new(player: Player) -> bool:
        if player.player_id not in settled:
            return True
        # One that's still for their first session
        buy_in = find_buy_in(session, player.player_id, None)
        return buy_in is not None and buy_in.status in SETTLED

    return [p for p in players if is_new(p)]


def session_to_buy_into(session: Session, player_id: int) -> LeagueSession | None:
    """The session a new player pays their buy-in for, whether or not they've paid it yet.

    It's the one their division plays in. While one session ends and the next begins, it's the one
    they'll have matches in. None if they don't owe one, or for players_without_session.
    """
    theirs = (
        select(SessionDivision.session_id)
        .join(Division, Division.division_id == SessionDivision.division_id)
        .join(DivisionPlayer, DivisionPlayer.division_id == Division.division_id)
        .where(
            DivisionPlayer.player_id == player_id,
            Division.active,
            Division.deleted == False,  # noqa: E712
        )
    )
    sessions = session.exec(
        select(LeagueSession)
        .where(
            LeagueSession.active,
            LeagueSession.deleted == False,  # noqa: E712
            LeagueSession.dues > 0,
            LeagueSession.session_id.in_(theirs),
        )
        .order_by(LeagueSession.session_id)
    ).all()
    scheduled_without_them = None
    for league_session in sessions:
        session_id = league_session.session_id
        if has_forfeited(session, player_id, session_id):
            continue
        buy_in = find_buy_in(session, player_id, session_id)
        is_settled = buy_in is not None and buy_in.status in SETTLED
        # Also if they've reported one for this session, which the admin can't confirm then
        if not is_settled and player_id in bought_in_before(session, session_id):
            continue
        if buy_in and buy_in.session_id == session_id:
            return league_session
        if not can_still_buy_in(session, session_id, player_id):
            continue
        if is_scheduled(session, session_id) and not _player_matches(
            session, session_id, player_id
        ):
            # Left out for not paying, unless it's a session from before they joined
            scheduled_without_them = league_session
            continue
        return league_session
    return scheduled_without_them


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
