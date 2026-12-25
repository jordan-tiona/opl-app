from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, or_, select

from models import BuyIn, Division, DivisionPlayer, Match, Player, SessionDivision, User
from models import Session as LeagueSession
from services.auth import get_current_user, require_admin
from services.buy_ins import (
    bought_in_before,
    buy_in_amount,
    can_still_buy_in,
    is_scheduled,
    session_to_buy_into,
)
from services.conduct import has_forfeited
from services.database import get_session
from services.email_service import BUY_IN_DUE
from services.scoring import league_now

router = APIRouter(prefix='/buy-ins')

BuyInStatus = Literal['unpaid', 'player_pending', 'confirmed']


class BuyInReport(BaseModel):
    payment_method: Literal['cashapp', 'venmo', 'zelle']


class MyBuyIn(BaseModel):
    session_id: int
    session_name: str
    amount: int
    status: BuyInStatus
    payment_method: str | None
    # None once it's past
    due_date: date | None


class PlayerBuyIn(BaseModel):
    session_id: int
    player_id: int
    player_name: str
    amount: int
    status: BuyInStatus
    payment_method: str | None
    player_confirmed_at: datetime | None


class PendingBuyIn(PlayerBuyIn):
    session_name: str


def _get_session(session: Session, session_id: int) -> LeagueSession:
    league_session = session.get(LeagueSession, session_id)
    if not league_session or league_session.deleted:
        raise HTTPException(status_code=404, detail='Session not found')
    if league_session.dues == 0:
        raise HTTPException(status_code=400, detail='This session has no dues, so no buy-in')
    return league_session


def _find(session: Session, session_id: int, player_id: int, lock: bool = False) -> BuyIn | None:
    query = select(BuyIn).where(BuyIn.session_id == session_id, BuyIn.player_id == player_id)
    return session.exec(query.with_for_update() if lock else query).first()


def _player_buy_in(player: Player, league_session: LeagueSession, buy_in: BuyIn | None) -> dict:
    return {
        'session_id': league_session.session_id,
        'player_id': player.player_id,
        'player_name': f'{player.first_name} {player.last_name}',
        'amount': buy_in.amount if buy_in else buy_in_amount(league_session),
        'status': buy_in.status if buy_in else 'unpaid',
        'payment_method': buy_in.payment_method if buy_in else None,
        'player_confirmed_at': buy_in.player_confirmed_at if buy_in else None,
    }


@router.get('/', response_model=list[PlayerBuyIn])
def get_session_buy_ins(
    session_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Where every new player of a session stands with their buy-in, including anyone who paid
    before they were put in a division."""
    league_session = _get_session(session, session_id)
    buy_ins = {
        b.player_id: b for b in session.exec(select(BuyIn).where(BuyIn.session_id == session_id))
    }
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
            or_(Player.player_id.in_(in_divisions), Player.player_id.in_(buy_ins)),
        )
        .order_by(Player.first_name, Player.last_name, Player.player_id)
    ).all()
    return [
        _player_buy_in(p, league_session, buy_ins.get(p.player_id))
        for p in players
        if p.player_id in buy_ins
        or not (p.player_id in before or has_forfeited(session, p.player_id, session_id))
    ]


@router.get('/pending/', response_model=list[PendingBuyIn])
def get_pending_buy_ins(
    session: Session = Depends(get_session), _admin: User = Depends(require_admin)
):
    """Buy-ins players say they've paid that an admin hasn't confirmed, oldest first."""
    rows = session.exec(
        select(BuyIn, Player, LeagueSession)
        .join(Player, Player.player_id == BuyIn.player_id)
        .join(LeagueSession, LeagueSession.session_id == BuyIn.session_id)
        .where(BuyIn.status == 'player_pending', LeagueSession.deleted == False)  # noqa: E712
        .order_by(BuyIn.player_confirmed_at)
    ).all()
    return [
        PendingBuyIn(**_player_buy_in(player, league_session, buy_in), session_name=league_session.name)
        for buy_in, player, league_session in rows
    ]


@router.get('/mine/', response_model=MyBuyIn | None)
def get_my_buy_in(
    session: Session = Depends(get_session), user: User = Depends(get_current_user)
):
    """The buy-in to show the player, if they have one to pay or wait for. A confirmed one is
    shown until their matches are scheduled."""
    if not user.player_id:
        return None
    league_session = session_to_buy_into(session, user.player_id)
    if not league_session:
        return None
    session_id = league_session.session_id
    buy_in = _find(session, session_id, user.player_id)
    if buy_in and buy_in.status == 'confirmed' and is_scheduled(session, session_id):
        return None
    if not buy_in and not can_still_buy_in(session, session_id, user.player_id):
        return None
    return MyBuyIn(
        session_id=session_id,
        session_name=league_session.name,
        amount=buy_in.amount if buy_in else buy_in_amount(league_session),
        status=buy_in.status if buy_in else 'unpaid',
        payment_method=buy_in.payment_method if buy_in else None,
        due_date=BUY_IN_DUE if league_now().date() <= BUY_IN_DUE else None,
    )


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
    league_session = _get_session(session, session_id)
    buy_in = _find(session, session_id, user.player_id, lock=True)
    if buy_in and buy_in.status == 'confirmed':
        raise HTTPException(status_code=400, detail='Your payment has already been confirmed')
    if not buy_in:
        due = session_to_buy_into(session, user.player_id)
        if (
            not due
            or due.session_id != session_id
            or not can_still_buy_in(session, session_id, user.player_id)
        ):
            raise HTTPException(status_code=400, detail="You don't have a buy-in for this session")
        buy_in = BuyIn(
            session_id=session_id,
            player_id=user.player_id,
            amount=buy_in_amount(league_session),
        )
    buy_in.payment_method = body.payment_method
    buy_in.player_confirmed_at = datetime.utcnow()
    session.add(buy_in)
    session.commit()
    session.refresh(buy_in)
    return buy_in


@router.patch('/{session_id}/{player_id}/confirm/', response_model=BuyIn)
def confirm_buy_in(
    session_id: int,
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """The admin has the player's money. It works without a report too, for cash."""
    from routers.match import _complete_if_dues_settled

    league_session = _get_session(session, session_id)
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail='Player not found')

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
    buy_in = _find(session, session_id, player_id, lock=True)
    if buy_in and buy_in.status == 'confirmed':
        raise HTTPException(status_code=400, detail='Payment is already confirmed')
    if player_id in bought_in_before(session, session_id):
        raise HTTPException(status_code=400, detail='They already paid to join an earlier session')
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
