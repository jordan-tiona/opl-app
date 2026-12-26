from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, or_, select

from models import BuyIn, Division, DivisionPlayer, Match, Player, SessionDivision, User
from models import Session as LeagueSession
from services.auth import get_current_user, require_admin
from services.buy_ins import (
    SETTLED,
    bought_in_before,
    buy_in_amount,
    find_buy_in,
    has_matches,
    never_played_for,
    players_without_session,
    session_to_buy_into,
)
from services.conduct import has_forfeited
from services.database import get_session
from services.email_service import BUY_IN_DUE
from services.scoring import league_now

router = APIRouter(prefix='/buy-ins')

BuyInStatus = Literal['unpaid', 'player_pending', 'confirmed', 'waived']


class BuyInReport(BaseModel):
    payment_method: Literal['cashapp', 'venmo', 'zelle']


class MyBuyIn(BaseModel):
    # None if they aren't in a session yet
    session_id: int | None
    session_name: str | None
    amount: int
    status: BuyInStatus
    payment_method: str | None
    # None once it's past
    due_date: date | None


class PlayerBuyIn(BaseModel):
    session_id: int | None
    player_id: int
    player_name: str
    amount: int
    status: BuyInStatus
    payment_method: str | None
    player_confirmed_at: datetime | None


class PendingBuyIn(PlayerBuyIn):
    session_name: str | None


def _get_session(session: Session, session_id: int) -> LeagueSession:
    league_session = session.get(LeagueSession, session_id)
    if not league_session or league_session.deleted:
        raise HTTPException(status_code=404, detail='Session not found')
    if league_session.dues == 0:
        raise HTTPException(status_code=400, detail='This session has no dues, so no buy-in')
    return league_session


def _player_buy_in(
    player: Player, league_session: LeagueSession | None, buy_in: BuyIn | None
) -> dict:
    return {
        'session_id': league_session.session_id if league_session else None,
        'player_id': player.player_id,
        'player_name': f'{player.first_name} {player.last_name}',
        'amount': buy_in.amount if buy_in else buy_in_amount(league_session),
        'status': buy_in.status if buy_in else 'unpaid',
        'payment_method': buy_in.payment_method if buy_in else None,
        'player_confirmed_at': buy_in.player_confirmed_at if buy_in else None,
    }


@router.get('/', response_model=list[PlayerBuyIn])
def get_buy_ins(
    session_id: int | None = None,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Where every new player of a session stands with their buy-in, or without one, the players
    who aren't in a session yet."""
    if session_id is None:
        return [
            _player_buy_in(p, None, find_buy_in(session, p.player_id, None))
            for p in players_without_session(session)
        ]
    league_session = _get_session(session, session_id)
    own = select(BuyIn.player_id).where(BuyIn.session_id == session_id)
    before = bought_in_before(session, session_id)
    in_divisions = (
        select(DivisionPlayer.player_id)
        .join(SessionDivision, SessionDivision.division_id == DivisionPlayer.division_id)
        .join(Division, Division.division_id == DivisionPlayer.division_id)
        .where(
            SessionDivision.session_id == session_id,
            Division.active,
            Division.deleted == False,  # noqa: E712
        )
    )
    players = session.exec(
        select(Player)
        .where(
            Player.deleted == False,  # noqa: E712
            or_(Player.player_id.in_(in_divisions), Player.player_id.in_(own)),
        )
        .order_by(Player.first_name, Player.last_name, Player.player_id)
    ).all()
    listed = []
    for player in players:
        buy_in = find_buy_in(session, player.player_id, session_id)
        if not (buy_in and buy_in.status in SETTLED) and player.player_id in before:
            continue
        if not buy_in and has_forfeited(session, player.player_id, session_id):
            continue
        listed.append(_player_buy_in(player, league_session, buy_in))
    return listed


@router.get('/pending/', response_model=list[PendingBuyIn])
def get_pending_buy_ins(
    session: Session = Depends(get_session), _admin: User = Depends(require_admin)
):
    """Buy-ins players say they've paid that an admin can still confirm, oldest first."""
    rows = session.exec(
        select(BuyIn, Player, LeagueSession)
        .join(Player, Player.player_id == BuyIn.player_id)
        .join(LeagueSession, LeagueSession.session_id == BuyIn.session_id, isouter=True)
        .where(
            BuyIn.status == 'player_pending',
            Player.deleted == False,  # noqa: E712
            or_(BuyIn.session_id.is_(None), LeagueSession.dues > 0),
        )
        .order_by(BuyIn.player_confirmed_at)
    ).all()
    pending = []
    for buy_in, player, league_session in rows:
        if player.player_id in bought_in_before(session, buy_in.session_id):
            continue
        if league_session and league_session.deleted:
            # What they sent counts for their next session instead, unless they played in this one
            if not never_played_for(session, buy_in):
                continue
            league_session = None
        pending.append(
            PendingBuyIn(
                **_player_buy_in(player, league_session, buy_in),
                session_name=league_session.name if league_session else None,
            )
        )
    return pending


@router.get('/mine/', response_model=MyBuyIn | None)
def get_my_buy_in(
    session: Session = Depends(get_session), user: User = Depends(get_current_user)
):
    """The buy-in to show the player, if they have one to pay or wait for. A confirmed or waived one
    is shown until they have matches."""
    if not user.player_id:
        return None
    league_session = session_to_buy_into(session, user.player_id)
    if not league_session and not players_without_session(session, user.player_id):
        return None
    session_id = league_session.session_id if league_session else None
    buy_in = find_buy_in(session, user.player_id, session_id)
    if (
        league_session
        and buy_in
        and buy_in.status in SETTLED
        and has_matches(session, session_id, user.player_id)
    ):
        return None
    return MyBuyIn(
        session_id=session_id,
        session_name=league_session.name if league_session else None,
        amount=buy_in.amount if buy_in else buy_in_amount(league_session),
        status=buy_in.status if buy_in else 'unpaid',
        payment_method=buy_in.payment_method if buy_in else None,
        due_date=BUY_IN_DUE if league_now().date() <= BUY_IN_DUE else None,
    )


@router.post('/', response_model=BuyIn)
def report_buy_in_without_session(
    body: BuyInReport,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """A player who wasn't in a session yet says they've paid. They may have been put in one since
    they opened the page."""
    if not user.player_id:
        raise HTTPException(status_code=403, detail='No player linked to this account')
    return _report(session, user.player_id, session_to_buy_into(session, user.player_id), body)


@router.post('/{session_id}/', response_model=BuyIn)
def report_buy_in(
    session_id: int,
    body: BuyInReport,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """A player says they've paid their buy-in."""
    if not user.player_id:
        raise HTTPException(status_code=403, detail='No player linked to this account')
    return _report(session, user.player_id, _get_session(session, session_id), body)


def _report(
    session: Session, player_id: int, league_session: LeagueSession | None, body: BuyInReport
) -> BuyIn:
    session_id = league_session.session_id if league_session else None
    buy_in = find_buy_in(session, player_id, session_id, lock=True)
    if buy_in and buy_in.status == 'confirmed':
        raise HTTPException(status_code=400, detail='Your payment has already been confirmed')
    if buy_in and buy_in.status == 'waived':
        raise HTTPException(
            status_code=400, detail="Your buy-in was waived, so there's nothing to pay"
        )
    if not buy_in:
        if league_session:
            due = session_to_buy_into(session, player_id)
            if not due or due.session_id != session_id:
                raise HTTPException(
                    status_code=400, detail="You don't have a buy-in for this session"
                )
        elif not players_without_session(session, player_id):
            raise HTTPException(status_code=400, detail="You don't have a buy-in to pay")
        buy_in = BuyIn(
            session_id=session_id,
            player_id=player_id,
            amount=buy_in_amount(league_session),
        )
    buy_in.payment_method = body.payment_method
    buy_in.player_confirmed_at = datetime.utcnow()
    session.add(buy_in)
    session.commit()
    session.refresh(buy_in)
    return buy_in


@router.patch('/players/{player_id}/confirm/', response_model=BuyIn)
def confirm_buy_in_without_session(
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """The admin has the money of a player who wasn't in a session yet."""
    return _confirm(session, player_id, _session_by_now(session, player_id))


@router.patch('/players/{player_id}/waive/', response_model=BuyIn)
def waive_buy_in_without_session(
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """A player who wasn't in a session yet doesn't have to pay a buy-in."""
    return _waive(session, player_id, _session_by_now(session, player_id))


@router.delete('/players/{player_id}/waive/')
def undo_waive_without_session(
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """A player who wasn't in a session yet has to pay after all."""
    return _undo_waive(session, player_id, _session_by_now(session, player_id))


@router.patch('/{session_id}/{player_id}/confirm/', response_model=BuyIn)
def confirm_buy_in(
    session_id: int,
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """The admin has the player's money. It works without a report too, for cash."""
    league_session = _get_session(session, session_id)
    _get_player(session, player_id)
    return _confirm(session, player_id, league_session)


@router.patch('/{session_id}/{player_id}/waive/', response_model=BuyIn)
def waive_buy_in(
    session_id: int,
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """The player doesn't have to pay a buy-in. They pay dues for every match instead."""
    league_session = _get_session(session, session_id)
    _get_player(session, player_id)
    return _waive(session, player_id, league_session)


@router.delete('/{session_id}/{player_id}/waive/')
def undo_waive(
    session_id: int,
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """The player has to pay after all."""
    league_session = _get_session(session, session_id)
    _get_player(session, player_id)
    return _undo_waive(session, player_id, league_session)


def _session_by_now(session: Session, player_id: int) -> LeagueSession | None:
    """The session of a player who wasn't in one when the admin opened the page, if they've been
    put in one since."""
    _get_player(session, player_id)
    league_session = session_to_buy_into(session, player_id)
    if (
        not league_session
        and not find_buy_in(session, player_id, None)
        and not players_without_session(session, player_id)
    ):
        raise HTTPException(status_code=400, detail="They don't have a buy-in to pay")
    return league_session


def _get_player(session: Session, player_id: int) -> Player:
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail='Player not found')
    return player


def _confirm(session: Session, player_id: int, league_session: LeagueSession | None) -> BuyIn:
    from routers.match import _complete_if_dues_settled

    session_id = league_session.session_id if league_session else None

    # Locked before the buy-in, in the same order as when a score is confirmed. Otherwise the two
    # could wait for each other.
    waiting = session.exec(
        select(Match)
        .where(
            Match.session_id == session_id,
            Match.score_status == 'confirmed',
            Match.completed == False,  # noqa: E712
            Match.deleted == False,  # noqa: E712
            or_(Match.player1_id == player_id, Match.player2_id == player_id),
        )
        .order_by(Match.scheduled_date, Match.match_id)
        .with_for_update()
    ).all()
    buy_in = find_buy_in(session, player_id, session_id, lock=True)
    if buy_in and buy_in.status == 'confirmed':
        raise HTTPException(status_code=400, detail='Payment is already confirmed')
    if buy_in and buy_in.status == 'waived':
        raise HTTPException(status_code=400, detail='Their buy-in is waived. Undo that first.')
    if player_id in bought_in_before(session, session_id):
        raise HTTPException(status_code=400, detail='They already joined with an earlier session')
    if not buy_in:
        buy_in = BuyIn(
            session_id=session_id, player_id=player_id, amount=buy_in_amount(league_session)
        )
    buy_in.status = 'confirmed'
    buy_in.admin_confirmed_at = datetime.utcnow()
    session.add(buy_in)
    session.flush()

    # It may cover matches that were only waiting for these dues
    for match in waiting:
        _complete_if_dues_settled(match, session)

    session.commit()
    session.refresh(buy_in)
    return buy_in


def _waive(session: Session, player_id: int, league_session: LeagueSession | None) -> BuyIn:
    session_id = league_session.session_id if league_session else None
    buy_in = find_buy_in(session, player_id, session_id, lock=True)
    if buy_in and buy_in.status == 'waived':
        raise HTTPException(status_code=400, detail='Their buy-in is already waived')
    if buy_in:
        # The page may have been opened before they paid
        raise HTTPException(status_code=400, detail="They've already sent their buy-in")
    if player_id in bought_in_before(session, session_id):
        raise HTTPException(status_code=400, detail='They already joined with an earlier session')
    buy_in = BuyIn(
        session_id=session_id,
        player_id=player_id,
        amount=0,
        admin_confirmed_at=datetime.utcnow(),
        status='waived',
    )
    session.add(buy_in)
    session.commit()
    session.refresh(buy_in)
    return buy_in


def _undo_waive(session: Session, player_id: int, league_session: LeagueSession | None) -> dict:
    session_id = league_session.session_id if league_session else None
    buy_in = find_buy_in(session, player_id, session_id, lock=True)
    if not buy_in or buy_in.status != 'waived':
        raise HTTPException(status_code=400, detail="Their buy-in isn't waived")
    session.delete(buy_in)
    session.commit()
    return {'ok': True}
