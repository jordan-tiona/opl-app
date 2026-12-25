import asyncio
import logging
from datetime import datetime, timedelta

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlmodel import Session, func, or_, select

from models import Match, MatchMessage, MatchScoreSubmission, Player
from models import Session as SessionModel
from services.conduct import Outbox
from services.database import engine
from services.disputes import settle_mismatch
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
                Match.incompleted == False,  # noqa: E712
                Match.deleted == False,  # noqa: E712
                Match.is_bye == False,  # noqa: E712
                Match.reminder_sent == False,  # noqa: E712
                or_(
                    Match.session_id == None,  # noqa: E711
                    Match.session_id.in_(
                        select(SessionModel.session_id).where(SessionModel.active)
                    ),
                ),
            )
        ).all()

        for match in matches:
            player1 = session.get(Player, match.player1_id)
            player2 = session.get(Player, match.player2_id)
            if player1.deleted or player2.deleted:
                continue  # it can't be played
            when = _describe_when(session, match)

            tasks = [
                send_match_reminder(
                    player_email=player.email,
                    player_id=player.player_id,
                    player_name=player.first_name,
                    opponent_name=f'{opponent.first_name} {opponent.last_name}',
                    opponent_rating=opponent.rating,
                    weight=weight,
                    opponent_weight=opponent_weight,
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
    time = (
        f' at {league_session.match_time}' if league_session and league_session.match_time else ''
    )
    return (
        f'scheduled for **today** ({match.scheduled_date:%A, %B} {match.scheduled_date.day}){time}'
    )


async def send_chat_notifications() -> None:
    """Email players the match chat messages they haven't read in the app."""
    if not player_emails_enabled():
        return

    now = datetime.utcnow()
    with Session(engine) as session:
        waiting = session.exec(
            select(MatchMessage)
            .join(Match, Match.match_id == MatchMessage.match_id)
            .where(
                # A forfeit turns matches into byes, which have no one to email
                Match.is_bye == False,  # noqa: E712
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

            if match.deleted or recipient.deleted or not recipient.email_notifications:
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
    """Settle scores that still don't match after 24 hours: by the rules if they can be,
    otherwise by sending them to the admin."""
    cutoff = datetime.utcnow() - timedelta(hours=24)
    outbox = Outbox()

    with Session(engine) as session:
        stale = session.exec(
            select(MatchScoreSubmission)
            .where(MatchScoreSubmission.status == 'needs_review')
            .where(MatchScoreSubmission.needs_review_since <= cutoff)
        ).all()

        by_match: dict[int, list[MatchScoreSubmission]] = {}
        for sub in stale:
            by_match.setdefault(sub.match_id, []).append(sub)

        for match_id, subs in by_match.items():
            db_match = session.get(Match, match_id)
            if not db_match or db_match.completed or db_match.incompleted or db_match.deleted:
                continue
            outcome = settle_mismatch(session, db_match, subs, outbox)
            logger.info('Score mismatch in match %s settled: %s', match_id, outcome)

        session.commit()

    await outbox.send()


def start_scheduler() -> None:
    scheduler.add_job(
        send_match_reminders, 'cron', hour=8, minute=0, timezone=LEAGUE_TZ, id='match_reminders'
    )
    scheduler.add_job(send_chat_notifications, 'interval', minutes=1, id='chat_notifications')
    scheduler.add_job(
        escalate_score_mismatches, 'interval', hours=1, id='escalate_score_mismatches'
    )
    scheduler.start()


def stop_scheduler() -> None:
    scheduler.shutdown(wait=False)
