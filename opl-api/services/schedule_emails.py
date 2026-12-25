"""Emailing players their matches when a session is scheduled."""

import logging
from datetime import datetime
from html import escape

from sqlmodel import Session, select

from models import Division, Match, Player
from models import Session as LeagueSession
from services.email_service import player_emails_enabled, send_schedule
from services.scoring import league_now, match_week_bounds, week_number

logger = logging.getLogger(__name__)


def get_recipients(session: Session, matches: list[Match]) -> list[Player]:
    """The players in these matches who can be emailed about them."""
    if not player_emails_enabled():
        return []
    ids = {p for m in matches for p in (m.player1_id, m.player2_id) if p}
    players = session.exec(
        select(Player).where(
            Player.player_id.in_(ids),
            Player.deleted == False,  # noqa: E712
            Player.email_notifications == True,  # noqa: E712
        )
    ).all()
    return [p for p in players if p.email]


def _describe_dates(match: Match, league_session: LeagueSession) -> str:
    def day(date: datetime) -> str:
        return f'{date:%b} {date.day}'

    if match.is_weekly:
        return ' – '.join(day(d) for d in match_week_bounds(match.scheduled_date))
    time = f' at {league_session.match_time}' if league_session.match_time else ''
    return f'{match.scheduled_date:%a}, {day(match.scheduled_date)}{time}'


def write_schedules(
    session: Session, league_session: LeagueSession, new: list[Match], replaced: list[Match]
) -> list[dict]:
    """What to send each player in a new schedule, as the arguments of send_schedule.

    A schedule made mid-session starts next week, so this week's match is included if it hasn't
    been played. One with a score has been, even if its dues aren't confirmed yet.
    """
    matches = session.exec(
        select(Match)
        .where(Match.session_id == league_session.session_id, Match.deleted == False)  # noqa: E712
        .order_by(Match.scheduled_date, Match.match_id)
    ).all()
    start = min(match_week_bounds(d)[0] for d in (new[0].scheduled_date, league_now()))
    upcoming = [
        m
        for m in matches
        if m.scheduled_date >= start
        and not (m.completed or m.incompleted)
        and m.score_status is None
    ]
    ids = {p for m in upcoming for p in (m.player1_id, m.player2_id) if p}
    names = {
        p.player_id: f'{p.first_name} {p.last_name}'
        for p in session.exec(select(Player).where(Player.player_id.in_(ids)))
    }

    had_one = {p for m in replaced for p in (m.player1_id, m.player2_id)}

    emails = []
    for player in get_recipients(session, new):
        own = [m for m in upcoming if player.player_id in (m.player1_id, m.player2_id)]
        division_ids = {m.division_id for m in own}
        rows = []
        for m in own:
            opponent = m.player2_id if m.player1_id == player.player_id else m.player1_id
            week = week_number(m.scheduled_date, matches[0].scheduled_date)
            dates = _describe_dates(m, league_session)
            if len(division_ids) > 1:
                dates += f', {escape(session.get(Division, m.division_id).name)}'
            rows.append((week, dates, names.get(opponent)))
        emails.append(
            {
                'player_email': player.email,
                'player_id': player.player_id,
                'player_name': player.first_name,
                'session_name': league_session.name,
                'rows': rows,
                'any_day': all(m.is_weekly for m in own),
                'is_replacement': player.player_id in had_one,
            }
        )
    return emails


async def send_schedules(emails: list[dict]) -> None:
    for email in emails:
        try:
            await send_schedule(**email)
        except Exception:  # one failed email must not stop the rest
            logger.exception('Schedule email failed for player %s', email['player_id'])
