import asyncio
import logging
from datetime import datetime, timedelta

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlmodel import Session, func, select

from models import Match, MatchMessage, MatchScoreSubmission, Message, MessageRecipient, Player
from models import Session as SessionModel
from services.database import engine
from services.email_service import (
    player_emails_enabled,
    send_chat_notification,
    send_match_reminder,
)
from services.scoring import LEAGUE_TZ, match_week_bounds

logger = logging.getLogger(__name__)

# Give the opponent time to read a message in the app before emailing it.
CHAT_EMAIL_DELAY = timedelta(minutes=2)
# At most one email per chat this often; later messages wait for the next one.
CHAT_EMAIL_INTERVAL = timedelta(minutes=15)

scheduler = AsyncIOScheduler()


async def send_match_reminders() -> None:
    """Send reminder emails for today's matches, and on Mondays for the week's flexible ones."""
    if not player_emails_enabled():
        return

    today_start = datetime.now(LEAGUE_TZ).replace(
        hour=0, minute=0, second=0, microsecond=0, tzinfo=None
    )
    today_end = today_start + timedelta(days=1)

    with Session(engine) as session:
        matches = session.exec(
            select(Match).where(
                Match.scheduled_date >= today_start,
                Match.scheduled_date < today_end,
                Match.completed == False,  # noqa: E712
                Match.deleted == False,  # noqa: E712
                Match.is_bye == False,  # noqa: E712
                Match.reminder_sent == False,  # noqa: E712
            )
        ).all()

        for match in matches:
            player1 = session.get(Player, match.player1_id)
            player2 = session.get(Player, match.player2_id)
            when = _describe_when(session, match)

            tasks = [
                send_match_reminder(
                    player_email=player.email,
                    player_id=player.player_id,
                    player_name=player.first_name,
                    opponent_name=f'{opponent.first_name} {opponent.last_name}',
                    opponent_rating=opponent.rating,
                    weight=f'{weight}:{opponent_weight}',
                    when=when,
                    match_id=match.match_id,
                )
                for player, opponent, weight, opponent_weight in (
                    (player1, player2, match.player1_weight, match.player2_weight),
                    (player2, player1, match.player2_weight, match.player1_weight),
                )
                if player.match_reminders
            ]
            for result in await asyncio.gather(*tasks, return_exceptions=True):
                if isinstance(result, Exception):
                    logger.error('Match reminder failed for match %s: %s', match.match_id, result)

            match.reminder_sent = True
            session.add(match)

        session.commit()


def _describe_when(session: Session, match: Match) -> str:
    if match.is_weekly:
        start, end = match_week_bounds(match.scheduled_date)
        return f'to play **this week** ({start:%B} {start.day} to {end:%B} {end.day})'

    league_session = session.get(SessionModel, match.session_id) if match.session_id else None
    time = f' at {league_session.match_time}' if league_session and league_session.match_time else ''
    return f'scheduled for **today** ({match.scheduled_date:%A, %B} {match.scheduled_date.day}){time}'


async def send_chat_notifications() -> None:
    """Email players the match chat messages they haven't read in the app."""
    if not player_emails_enabled():
        return

    now = datetime.utcnow()
    with Session(engine) as session:
        waiting = session.exec(
            select(MatchMessage)
            .where(
                MatchMessage.read_at == None,  # noqa: E711
                MatchMessage.notified_at == None,  # noqa: E711
                MatchMessage.created_at <= now - CHAT_EMAIL_DELAY,
                # After an outage, don't send a pile of old news.
                MatchMessage.created_at > now - timedelta(days=1),
            )
            .order_by(MatchMessage.message_id)
        ).all()

        by_sender: dict[tuple[int, int], list[MatchMessage]] = {}
        for message in waiting:
            by_sender.setdefault((message.match_id, message.sender_id), []).append(message)

        for (match_id, sender_id), messages in by_sender.items():
            last_email = session.exec(
                select(func.max(MatchMessage.notified_at)).where(
                    MatchMessage.match_id == match_id, MatchMessage.sender_id == sender_id
                )
            ).one()
            if last_email and last_email > now - CHAT_EMAIL_INTERVAL:
                continue

            match = session.get(Match, match_id)
            sender = session.get(Player, sender_id)
            recipient = session.get(
                Player, match.player2_id if sender_id == match.player1_id else match.player1_id
            )
            texts = [m.body for m in messages]
            week_start, _ = match_week_bounds(match.scheduled_date)

            # Saved before sending: a failure may lose an email, but never repeats one.
            for message in messages:
                message.notified_at = now
                session.add(message)
            session.commit()

            if match.deleted or not recipient.email_notifications:
                continue
            try:
                await send_chat_notification(
                    player_email=recipient.email,
                    player_id=recipient.player_id,
                    player_name=recipient.first_name,
                    sender_name=f'{sender.first_name} {sender.last_name}',
                    messages=texts,
                    week=f'{week_start:%B} {week_start.day}',
                    match_id=match_id,
                )
            except Exception:
                logger.exception('Chat email failed for match %s', match_id)


async def escalate_score_mismatches() -> None:
    """Escalate needs_review submissions older than 24 hours to disputed and notify admin."""
    cutoff = datetime.utcnow() - timedelta(hours=24)

    with Session(engine) as session:
        from models.user import User as UserModel
        from sqlalchemy import or_

        stale = session.exec(
            select(MatchScoreSubmission)
            .where(MatchScoreSubmission.status == "needs_review")
            .where(MatchScoreSubmission.needs_review_since <= cutoff)
        ).all()

        if not stale:
            return

        # Group by match so we update all submissions for a match together
        by_match: dict[int, list[MatchScoreSubmission]] = {}
        for sub in stale:
            by_match.setdefault(sub.match_id, []).append(sub)

        admin_user = session.exec(select(UserModel).where(UserModel.is_admin == True)).first()  # noqa: E712

        for match_id, subs in by_match.items():
            db_match = session.get(Match, match_id)
            if not db_match or db_match.completed:
                continue

            for sub in subs:
                sub.status = "disputed"
                session.add(sub)

            db_match.score_status = "disputed"
            db_match.disputed_at = datetime.utcnow()
            session.add(db_match)

            if admin_user:
                player1 = session.get(Player, db_match.player1_id)
                player2 = session.get(Player, db_match.player2_id)
                p1_name = f"{player1.first_name} {player1.last_name}" if player1 else f"Player {db_match.player1_id}"
                p2_name = f"{player2.first_name} {player2.last_name}" if player2 else f"Player {db_match.player2_id}"

                msg = Message(
                    subject=f"Score Dispute Escalated – Match #{match_id}",
                    body=(
                        f"The score mismatch between {p1_name} and {p2_name} for Match #{match_id} "
                        f"was not resolved within 24 hours and has been escalated.\n\n"
                        f"Please review the submitted scores and resolve the dispute."
                    ),
                    sender_id=admin_user.user_id,
                    recipient_type="player",
                )
                session.add(msg)
                session.flush()

                recipients = [pid for pid in (db_match.player1_id, db_match.player2_id, admin_user.player_id) if pid]
                for pid in recipients:
                    session.add(MessageRecipient(message_id=msg.message_id, player_id=pid))

        session.commit()


def start_scheduler() -> None:
    scheduler.add_job(
        send_match_reminders, 'cron', hour=8, minute=0, timezone=LEAGUE_TZ, id='match_reminders'
    )
    scheduler.add_job(send_chat_notifications, 'interval', minutes=1, id='chat_notifications')
    scheduler.add_job(escalate_score_mismatches, 'interval', hours=1, id='escalate_score_mismatches')
    scheduler.start()


def stop_scheduler() -> None:
    scheduler.shutdown(wait=False)
