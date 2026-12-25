import os
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from models import Game, Match, MatchScoreSubmission, Payment, Player, Session, User
from services.auth import get_current_user, require_admin
from services.database import get_session
from services.scoring import refresh_upcoming_matches

router = APIRouter(prefix="/payments")


class PaymentReport(BaseModel):
    # Not "buy_in", which only a buy-in's own dues have
    payment_method: Literal["cashapp", "venmo", "zelle"]


class PaymentMethods(BaseModel):
    """Where to send dues. None means the method is not offered."""

    cashapp: str | None
    venmo: str | None
    zelle: str | None


class PendingPayment(BaseModel):
    match_id: int
    player_id: int
    opponent_id: int | None
    scheduled_date: datetime
    amount: float
    payment_method: str | None
    player_confirmed_at: datetime | None


@router.get("/", response_model=list[Payment])
def get_player_payments(
    player_id: int,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    """Get all payment records for a player across all matches."""
    return session.exec(select(Payment).where(Payment.player_id == player_id)).all()


@router.get("/pending/", response_model=list[PendingPayment])
def get_pending_payments(
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Payments players have reported that an admin hasn't confirmed, oldest first."""
    rows = session.exec(
        select(Payment, Match)
        .join(Match, Payment.match_id == Match.match_id)
        .where(Payment.status == "player_pending", Match.deleted == False)  # noqa: E712
        .order_by(Payment.player_confirmed_at)
    ).all()
    return [
        PendingPayment(
            match_id=match.match_id,
            player_id=payment.player_id,
            opponent_id=match.player2_id if payment.player_id == match.player1_id else match.player1_id,
            scheduled_date=match.scheduled_date,
            amount=payment.amount,
            payment_method=payment.payment_method,
            player_confirmed_at=payment.player_confirmed_at,
        )
        for payment, match in rows
    ]


@router.get("/methods/", response_model=PaymentMethods)
def get_payment_methods(_user: User = Depends(get_current_user)):
    """Get the league's payment accounts.

    These may be personal accounts, so they are only for signed-in members. Keep
    them out of the repo and the UI build, both of which are public.
    """
    return PaymentMethods(
        cashapp=os.environ.get("CASHAPP_HANDLE", "").strip().removeprefix("$") or None,
        venmo=os.environ.get("VENMO_HANDLE", "").strip().removeprefix("@") or None,
        zelle=os.environ.get("ZELLE_INFO", "").strip() or None,
    )


@router.get("/{match_id}/", response_model=list[Payment])
def get_match_payments(
    match_id: int,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    return session.exec(select(Payment).where(Payment.match_id == match_id)).all()


@router.post("/{match_id}/", response_model=Payment)
def report_payment(
    match_id: int,
    body: PaymentReport,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Player self-reports that they have submitted payment."""
    db_match = session.get(Match, match_id)
    if not db_match or db_match.deleted:
        raise HTTPException(status_code=404, detail="Match not found")
    if db_match.completed:
        raise HTTPException(status_code=400, detail="Match is already completed")
    if db_match.is_bye:
        raise HTTPException(status_code=400, detail="Bye matches do not require payment")
    opl_session = session.get(Session, db_match.session_id) if db_match.session_id else None
    if opl_session and opl_session.dues == 0:
        raise HTTPException(status_code=400, detail="This session does not require dues")
    if not user.player_id:
        raise HTTPException(status_code=403, detail="No player linked to this account")
    if user.player_id not in (db_match.player1_id, db_match.player2_id):
        raise HTTPException(status_code=403, detail="You are not a participant in this match")

    if db_match.score_status != "confirmed":
        raise HTTPException(
            status_code=400, detail="Dues can be paid once both players agree on the score"
        )

    dues = opl_session.dues if opl_session else 10

    existing = session.exec(
        select(Payment).where(
            Payment.match_id == match_id,
            Payment.player_id == user.player_id,
        )
    ).first()

    if existing:
        if existing.status == "confirmed":
            raise HTTPException(status_code=400, detail="Your payment has already been confirmed")
        existing.amount = dues
        existing.payment_method = body.payment_method
        existing.player_confirmed_at = datetime.utcnow()
        existing.status = "player_pending"
        session.add(existing)
        session.commit()
        session.refresh(existing)
        return existing

    payment = Payment(
        match_id=match_id,
        player_id=user.player_id,
        amount=dues,
        payment_method=body.payment_method,
        player_confirmed_at=datetime.utcnow(),
        status="player_pending",
    )
    session.add(payment)
    session.commit()
    session.refresh(payment)
    return payment


@router.patch("/{match_id}/{player_id}/confirm/", response_model=Payment)
def confirm_payment(
    match_id: int,
    player_id: int,
    session: Session = Depends(get_session),
    admin: User = Depends(require_admin),
):
    """Admin confirms that a player's payment has been received."""
    # Lock the match before reading anything. Otherwise two confirmations at once, or one at the
    # same time as the last score, would each find the match still waiting for the other.
    db_match = session.exec(
        select(Match).where(Match.match_id == match_id).with_for_update()
    ).first()

    payment = session.exec(
        select(Payment).where(
            Payment.match_id == match_id,
            Payment.player_id == player_id,
        )
    ).first()
    if not payment:
        raise HTTPException(status_code=404, detail="No payment record found for this player")
    if payment.status == "confirmed":
        raise HTTPException(status_code=400, detail="Payment is already confirmed")

    payment.admin_confirmed_at = datetime.utcnow()
    payment.status = "confirmed"
    session.add(payment)
    session.flush()

    # Check if both players have confirmed payments and score is confirmed → auto-complete
    if db_match and not db_match.completed and db_match.score_status == "confirmed":
        if _both_players_paid(db_match, session):
            _complete_match_from_submission(match_id, db_match, session)

    session.commit()
    session.refresh(payment)
    return payment


def _both_players_paid(db_match: Match, session: Session) -> bool:
    """Return True if an admin has confirmed both players' payments."""
    payments = session.exec(select(Payment).where(Payment.match_id == db_match.match_id)).all()
    confirmed_player_ids = {p.player_id for p in payments if p.status == "confirmed"}
    return (
        db_match.player1_id in confirmed_player_ids
        and db_match.player2_id in confirmed_player_ids
    )


def _complete_match_from_submission(match_id: int, db_match: Match, session: Session) -> None:
    """Complete a match using the confirmed score submission."""
    from utils import calculate_rating_change, get_player_weight

    submission = session.exec(
        select(MatchScoreSubmission).where(
            MatchScoreSubmission.match_id == match_id,
            MatchScoreSubmission.status == "confirmed",
        )
    ).first()
    if not submission:
        return

    import json
    games_data = json.loads(submission.games_json)

    player1 = session.get(Player, db_match.player1_id)
    player2 = session.get(Player, db_match.player2_id)
    db_match.player1_rating = player1.rating if player1 else db_match.player1_rating
    db_match.player2_rating = player2.rating if player2 else db_match.player2_rating

    for game_data in games_data:
        winner = session.get(Player, game_data["winner_id"])
        loser = session.get(Player, game_data["loser_id"])

        winner_change, loser_change = calculate_rating_change(
            winner.games_played,
            loser.games_played,
            game_data["balls_remaining"],
            get_player_weight(db_match, game_data["loser_id"]),
        )

        session.add(Game(
            match_id=match_id,
            winner_id=game_data["winner_id"],
            loser_id=game_data["loser_id"],
            winner_rating=winner.rating,
            loser_rating=loser.rating,
            winner_rating_change=winner_change,
            loser_rating_change=loser_change,
            balls_remaining=game_data["balls_remaining"],
            played_date=datetime.utcnow(),
        ))

        winner.rating += winner_change
        loser.rating += loser_change
        winner.games_played += 1
        loser.games_played += 1

    game_wins: dict[int, int] = {}
    for g in games_data:
        game_wins[g["winner_id"]] = game_wins.get(g["winner_id"], 0) + 1
    if game_wins:
        db_match.winner_id = max(game_wins, key=game_wins.get)
        db_match.loser_id = (
            db_match.player2_id if db_match.winner_id == db_match.player1_id else db_match.player1_id
        )

    db_match.completed = True
    session.add(db_match)

    refresh_upcoming_matches(session, [db_match.player1_id, db_match.player2_id])
