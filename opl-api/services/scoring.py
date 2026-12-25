"""Match rules shared by more than one part of the API."""

from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import or_
from sqlmodel import Session, select

from models import Match, MatchScoreSubmission, Payment, Player
from utils import get_match_weight

# Match dates are stored without a time zone and mean local time here.
LEAGUE_TZ = ZoneInfo('America/Denver')


def match_week_bounds(scheduled_date: datetime) -> tuple[datetime, datetime]:
    """Return the Monday 00:00 and Sunday 23:59:59 of the week containing scheduled_date."""
    monday = scheduled_date - timedelta(days=scheduled_date.weekday())
    week_start = monday.replace(hour=0, minute=0, second=0, microsecond=0)
    week_end = week_start + timedelta(days=6, hours=23, minutes=59, seconds=59)
    return week_start, week_end


def week_number(date: datetime, session_start: datetime) -> int:
    """Which week of the session the date is in, counting from the week of its first match."""
    return (match_week_bounds(date)[0] - match_week_bounds(session_start)[0]).days // 7 + 1


def league_now() -> datetime:
    """The local time here, without a time zone, to compare with match dates."""
    return datetime.now(LEAGUE_TZ).replace(tzinfo=None, microsecond=0)


def to_league_time(utc: datetime) -> datetime:
    """A saved UTC time as local time here, to compare with match dates."""
    return utc.replace(tzinfo=UTC).astimezone(LEAGUE_TZ).replace(tzinfo=None)


def week_has_started(scheduled_date: datetime, as_of: datetime | None = None) -> bool:
    """Whether the week of scheduled_date has begun, or had by as_of, in league time."""
    return match_week_bounds(scheduled_date)[0] <= (as_of or league_now())


def is_match_week(scheduled_date: datetime, weeks_early: int = 0) -> bool:
    """Whether it is the week of the match, or up to weeks_early before it."""
    week_start, week_end = match_week_bounds(scheduled_date)
    return week_start - timedelta(weeks=weeks_early) <= league_now() <= week_end


def get_started_matches(session: Session, matches: Iterable[Match]) -> set[int]:
    """Return the IDs of the matches that players have already scored or paid for."""
    match_ids = [m.match_id for m in matches]
    return {
        match_id
        for model in (MatchScoreSubmission, Payment)
        for match_id in session.exec(select(model.match_id).where(model.match_id.in_(match_ids)))
    }


def delete_unplayed_matches(session: Session, matches: Iterable[Match]) -> None:
    """Soft-delete the matches that leave no record, when their division or session is deleted.

    Played ones stay in the players' history, and so do voided ones, ones marked as not played,
    and ones with a score or a payment. Byes so far are part of the standings.
    """
    matches = list(matches)
    started = get_started_matches(session, matches)
    for match in matches:
        past_bye = match.is_bye and week_has_started(match.scheduled_date)
        settled = match.completed or match.incompleted or past_bye
        if not settled and match.match_id not in started:
            match.deleted = True
            session.add(match)


def set_match_weights(session: Session, match: Match) -> None:
    """Set the match's ratings and weights from its players' current ratings."""
    player1 = session.get(Player, match.player1_id)
    match.player1_rating = player1.rating
    if match.player2_id is not None:
        player2 = session.get(Player, match.player2_id)
        match.player2_rating = player2.rating
        match.player1_weight, match.player2_weight = get_match_weight(
            player1.rating, player2.rating
        )
    session.add(match)


def refresh_upcoming_matches(session: Session, player_ids: Iterable[int]) -> None:
    """Bring ratings and weights on the players' upcoming matches up to date.

    The weights are final once the match's week starts. Otherwise they could change between
    two games, or after the score was entered, which only means something with its weights.
    """
    ids = list(player_ids)
    matches = session.exec(
        select(Match).where(
            Match.completed == False,  # noqa: E712
            Match.deleted == False,  # noqa: E712
            or_(Match.player1_id.in_(ids), Match.player2_id.in_(ids)),
        )
    ).all()
    for match in matches:
        if not week_has_started(match.scheduled_date):
            set_match_weights(session, match)
