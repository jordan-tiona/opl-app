import hashlib
import json
import logging
import math
import os
import random
from datetime import date as date_type
from datetime import datetime, timedelta
from typing import Annotated, NamedTuple

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import and_, func, or_
from sqlmodel import Field, Session, SQLModel, select

from models import Division, DivisionPlayer, Forfeit, Game, Match, MatchScoreSubmission, Message, MessageRecipient, Payment, Player, ScoreSubmissionResponse, Session, SessionDivision, User
from services.auth import get_current_user, require_admin
from services.database import get_session
from services.email_service import player_emails_enabled, send_score_mismatch
from services.buy_ins import bought_in, find_buy_in, tie_to_session, use_buy_ins
from services.conduct import Outbox, bye_if_out, give_strike, post_message, unmake_bye
from services.disputes import accept_submission, void_match, would_be_voided
from services.plain_text import plain
from services.schedule_emails import get_recipients, send_schedules, write_schedules
from services.scoring import (
    get_started_matches,
    is_match_week,
    match_week_bounds,
    refresh_upcoming_matches,
    set_match_weights,
    week_has_started,
    week_number,
)
from services.standings import get_counted_byes, get_standings


logger = logging.getLogger(__name__)


# Fouls can take a player below zero. The score pages in the UI stop here too.
LOWEST_SCORE = -3


# The least time between emails to a player that a change to the other's score could mean strikes
MISMATCH_EMAIL_INTERVAL = timedelta(hours=4)


class GameInput(SQLModel):
    winner_id: int
    loser_id: int
    # How far the loser was from their weight. _validate_balls has the upper limit.
    balls_remaining: int = Field(ge=1)


class ScheduleInput(SQLModel):
    session_id: int
    start_date: datetime
    # How many weeks the session lasts. Without it, double decides: two full round robins or one.
    weeks: int | None = Field(default=None, ge=1, le=52)
    double: bool = True
    race: int = 3
    # From a preview: the seed draws the same matchups again, and the fingerprint makes sure of it
    seed: int | None = None
    fingerprint: str | None = None
    # Email each player their matches. A preview ignores it.
    send_email: bool = False
    # Left out of the schedule, because they haven't paid their buy-in
    excluded_player_ids: list[int] = []
    # Only these divisions get a new schedule, and the others keep theirs. Without it, all of them.
    division_ids: list[int] | None = None


class PreviewDivision(SQLModel):
    division_id: int
    name: str


class PreviewMatch(SQLModel):
    division_id: int
    player1_id: int
    player1_name: str
    player2_id: int | None
    player2_name: str | None
    # Counted from the session's first match, like everywhere else
    week: int
    is_bye: bool
    is_weekly: bool
    scheduled_date: datetime


class UnpaidPlayer(SQLModel):
    player_id: int
    name: str
    # "unpaid", or "player_pending" if they say they've paid
    status: str


class SchedulePreview(SQLModel):
    # Every division that gets scheduled. One without enough players has no matches.
    divisions: list[PreviewDivision]
    matches: list[PreviewMatch]
    # How many unplayed matches it would replace
    replaced: int
    # How many players could be emailed their matches
    emails: int
    # New players whose buy-in isn't confirmed, the ones left out too
    unpaid: list[UnpaidPlayer]
    seed: int
    fingerprint: str


class PlayerScore(SQLModel):
    player_id: int
    score: int
    # Matches, not games
    wins: int
    losses: int
    # Byes so far, and the points they added to score
    byes: int = 0
    bye_points: int = 0


router = APIRouter(
    prefix="/matches"
)


@router.get("/", response_model=list[Match])
def get_matches(
    start_date: date_type | None = None,
    end_date: date_type | None = None,
    player_id: int | None = None,
    match_id: int | None = None,
    session_id: int | None = None,
    division_id: int | None = None,
    completed: bool | None = None,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    if start_date is None and player_id is None and match_id is None and session_id is None and division_id is None:
        raise HTTPException(status_code=422, detail="At least one of start_date, player_id, match_id, session_id, or division_id is required")

    query = select(Match).where(Match.deleted == False)  # noqa: E712
    if match_id is not None:
        query = query.where(Match.match_id == match_id)
    if session_id is not None:
        query = query.where(Match.session_id == session_id)
    if division_id is not None:
        query = query.where(Match.division_id == division_id)
    if player_id is not None:
        query = query.where(or_(Match.player1_id == player_id, Match.player2_id == player_id))
    if start_date is not None:
        query = query.where(func.date(Match.scheduled_date) >= start_date)
    if end_date is not None:
        query = query.where(func.date(Match.scheduled_date) <= end_date)
    if completed is not None:
        query = query.where(Match.completed == completed)

    return session.exec(query.order_by(Match.scheduled_date)).all()


# How long a match the rules voided stays on the dashboard, in case the admin overturns it
VOIDED_SHOWN = timedelta(days=7)


@router.get("/to-settle/", response_model=list[Match])
def get_matches_to_settle(
    session: Session = Depends(get_session), _admin: User = Depends(require_admin)
):
    """Matches waiting on the admin, in any session: disputes, ones the rules voided this past
    week, and ones with a score that can't be finished because a player left."""
    left = select(Player.player_id).where(Player.deleted)
    return session.exec(
        select(Match)
        .where(
            Match.deleted == False,  # noqa: E712
            Match.completed == False,  # noqa: E712
            Match.is_bye == False,  # noqa: E712
            or_(
                Match.score_status == "disputed",
                and_(
                    Match.incompleted,
                    Match.dispute_outcome == "voided",
                    Match.disputed_at > datetime.utcnow() - VOIDED_SHOWN,
                ),
                and_(
                    Match.score_status.is_not(None),
                    or_(Match.player1_id.in_(left), Match.player2_id.in_(left)),
                ),
            ),
        )
        .order_by(Match.scheduled_date, Match.match_id)
    ).all()


@router.get("/scores/", response_model=list[PlayerScore])
def get_scores(
    session_id: int,
    division_id: int | None = None,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    """Get everyone who has played a match or had a bye in the session, in standings order."""
    query = select(Match).where(Match.session_id == session_id, Match.deleted == False)  # noqa: E712
    if division_id is not None:
        query = query.where(Match.division_id == division_id)
    matches = session.exec(query.where(Match.completed)).all()
    byes = get_counted_byes(session, session_id, session.exec(query.where(Match.is_bye)))
    return get_standings(session, matches, byes)


class SchedulePlan(NamedTuple):
    """What a new schedule changes. Nothing is saved yet."""

    divisions: list[Division]
    new: list[Match]
    # Unplayed matches that the new ones replace
    replaced: list[Match]
    # Voided matches that stop being byes too, because their players get a new match that week
    voided_byes: list[Match]
    # Byes deleted earlier, when their player forfeited
    forfeited_byes: list[Match]
    # Players whose buy-in isn't confirmed, scheduled or not, and how far along it is
    unpaid: list[tuple[Player, str]]

    def fingerprint(self) -> str:
        """Tells whether a schedule is still the one that was previewed. Ratings can change in
        between, because the weights follow them until each week starts anyway."""
        new = [
            (m.division_id, m.player1_id, m.player2_id, m.scheduled_date.isoformat(), m.race)
            for m in self.new
        ]
        replaced = sorted(m.match_id for m in self.replaced)
        return hashlib.sha256(json.dumps([new, replaced]).encode()).hexdigest()[:16]


def _plan_schedule(session: Session, body: ScheduleInput, seed: int) -> SchedulePlan:
    from models import Session as SessionModel
    from utils import schedule_round_robin as generate_schedule

    opl_session = session.get(SessionModel, body.session_id)
    if not opl_session or opl_session.deleted:
        raise HTTPException(status_code=404, detail=f"Session {body.session_id} not found")

    divisions = session.exec(
        select(Division)
        .join(SessionDivision, Division.division_id == SessionDivision.division_id)
        .where(
            SessionDivision.session_id == body.session_id,
            Division.active,
            Division.deleted == False,  # noqa: E712
        )
        .order_by(Division.division_id)
    ).all()
    if not divisions:
        raise HTTPException(status_code=400, detail="Choose the divisions for this session first")

    # Every match and bye the new schedule could change
    in_scope = [Match.session_id == body.session_id]
    if body.division_ids is not None:
        divisions = [d for d in divisions if d.division_id in body.division_ids]
        if len(divisions) != len(set(body.division_ids)):
            raise HTTPException(
                status_code=409,
                detail="The session's divisions changed, so nothing was scheduled. "
                       "Refresh the page and try again.",
            )
        in_scope.append(Match.division_id.in_(body.division_ids))

    first_monday = (body.start_date - timedelta(days=body.start_date.weekday())).date()

    has_played = session.exec(
        select(Match.match_id).where(
            Match.session_id == body.session_id,
            # Nobody misses a match on a schedule that wasn't used
            or_(Match.completed, Match.no_show_strike_id.is_not(None)),
            Match.deleted == False,  # noqa: E712
        )
    ).first() is not None

    current = session.exec(
        select(Match).where(
            Match.session_id == body.session_id,
            Match.deleted == False,  # noqa: E712
        )
    ).all()
    is_underway = has_played or any(is_match_week(m.scheduled_date) for m in current)

    def is_from_before(m: Match) -> bool:
        """Weeks before the new schedule stay once the session is underway: byes count in the
        standings, and players may have made plans for the matches. If nobody has played yet, past
        weeks are from a schedule with the wrong dates."""
        if m.scheduled_date.date() >= first_monday:
            return False
        if week_has_started(m.scheduled_date) and not is_match_week(m.scheduled_date):
            return has_played
        return is_underway

    def is_settled(m: Match) -> bool:
        """Voided, or marked as not played. A voided one can be a bye since its forfeit."""
        return m.incompleted or (m.is_bye and m.disputed_at is not None)

    unplayed = session.exec(
        select(Match).where(
            *in_scope,
            Match.completed == False,  # noqa: E712
            Match.deleted == False,  # noqa: E712
        )
    ).all()
    # In a week with a new match, a voided one goes back to being just void, not a bye as well
    voided_byes = [
        m
        for m in unplayed
        if m.is_bye and m.disputed_at is not None and m.scheduled_date.date() >= first_monday
    ]

    old_matches = [m for m in unplayed if not (is_settled(m) or is_from_before(m))]

    # A match players have already scored or paid for must not disappear
    in_progress = get_started_matches(session, old_matches)
    if in_progress:
        raise HTTPException(
            status_code=409,
            detail=f"{len(in_progress)} unfinished match(es) already have scores or payments. "
                   "Complete or void the ones with scores, and mark the others as not played, "
                   "before rescheduling.",
        )

    # The opponents and byes players have had so far, and the ones they still have before the new
    # schedule. One nobody played by the end of its week doesn't count.
    replaced_ids = {m.match_id for m in [*old_matches, *voided_byes]}
    earlier = [
        m
        for m in current
        if m.match_id not in replaced_ids
        and (
            m.is_bye
            or m.completed
            or m.score_status is not None
            or not week_has_started(m.scheduled_date)
            or is_match_week(m.scheduled_date)
        )
    ]

    # Byes removed when their player forfeited are replaced too
    deleted_byes = session.exec(
        select(Match).where(
            *in_scope,
            Match.deleted == True,  # noqa: E712
            Match.forfeited_by_player_id.is_not(None),
        )
    ).all()
    forfeited_byes = [m for m in deleted_byes if not is_from_before(m)]

    # Players who are out of the session stay out
    forfeited = select(Forfeit.player_id).where(
        Forfeit.session_id == body.session_id,
        Forfeit.reversed_at == None,  # noqa: E711
    )

    paid = bought_in(session, body.session_id)
    unpaid: dict[int, tuple[Player, str]] = {}

    rng = random.Random(seed)
    all_matches = []
    for division in divisions:
        players = session.exec(
            select(Player)
            .join(DivisionPlayer, Player.player_id == DivisionPlayer.player_id)
            .where(DivisionPlayer.division_id == division.division_id)
            .where(Player.deleted == False)  # noqa: E712
            .where(Player.player_id.not_in(forfeited))
            .order_by(Player.player_id)  # the seed only repeats a schedule in the same order
        ).all()
        if opl_session.dues > 0:
            for player in players:
                if player.player_id not in paid:
                    buy_in = find_buy_in(session, player.player_id, body.session_id)
                    unpaid[player.player_id] = (player, buy_in.status if buy_in else "unpaid")
        # Someone who has paid since they were left out is back in
        players = [
            p
            for p in players
            if p.player_id not in body.excluded_player_ids or p.player_id not in unpaid
        ]
        if not players:
            continue
        is_weekly = division.day_of_week is None
        if is_weekly:
            # Snap to Monday of the start week
            div_start_date = body.start_date - timedelta(days=body.start_date.weekday())
        else:
            # Snap to the correct day of week within the start week
            monday = body.start_date - timedelta(days=body.start_date.weekday())
            div_start_date = monday + timedelta(days=division.day_of_week)
        matches = generate_schedule(players, div_start_date, body.session_id, division.division_id, weeks=body.weeks, double=body.double, is_weekly=is_weekly, race=body.race, rng=rng, earlier=[m for m in earlier if m.division_id == division.division_id])
        all_matches.extend(matches)

    if not all_matches:
        raise HTTPException(status_code=404, detail="No players found in this session's divisions")

    return SchedulePlan(divisions, all_matches, old_matches, voided_byes, forfeited_byes, list(unpaid.values()))


@router.get("/schedule-round-robin/preview/", response_model=SchedulePreview)
def preview_round_robin(
    body: Annotated[ScheduleInput, Query()],
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """A schedule to look at first. Saving it with its seed and fingerprint gives the same one."""
    seed = random.randrange(2**31) if body.seed is None else body.seed
    plan = _plan_schedule(session, body, seed)
    ids = {p for m in plan.new for p in (m.player1_id, m.player2_id)}
    names = {
        p.player_id: f"{p.first_name} {p.last_name}"
        for p in session.exec(select(Player).where(Player.player_id.in_(ids)))
    }
    # The session starts with whatever stays from before, if anything does
    kept = select(func.min(Match.scheduled_date)).where(
        Match.session_id == body.session_id,
        Match.deleted == False,  # noqa: E712
        Match.match_id.not_in([m.match_id for m in plan.replaced]),
    )
    dates = [m.scheduled_date for m in plan.new]
    if first_kept := session.exec(kept).one():
        dates.append(first_kept)
    session_start = min(dates)
    return SchedulePreview(
        divisions=[d.model_dump() for d in plan.divisions],
        matches=[
            {
                **m.model_dump(),
                "player1_name": names[m.player1_id],
                "player2_name": names.get(m.player2_id),
                "week": week_number(m.scheduled_date, session_start),
            }
            for m in plan.new
        ],
        replaced=len(plan.replaced),
        emails=len(get_recipients(session, plan.new)),
        unpaid=[
            {"player_id": p.player_id, "name": f"{p.first_name} {p.last_name}", "status": status}
            for p, status in plan.unpaid
        ],
        seed=seed,
        fingerprint=plan.fingerprint(),
    )


def _announce_new_schedule(session: Session, plan: SchedulePlan) -> None:
    """Tell the players in the app when a schedule they had is replaced. The email is optional, and
    their last message can still say that matches against someone who left are byes."""
    for division in plan.divisions:
        new, replaced = (
            [m for m in matches if m.division_id == division.division_id]
            for matches in (plan.new, plan.replaced)
        )
        if not (new and replaced):
            continue
        start, _ = match_week_bounds(min(m.scheduled_date for m in new))
        post_message(
            session,
            f"{division.name} has a new schedule",
            f"{plain(division.name)} has a new schedule, starting the week of {start:%B} "
            f"{start.day}. It replaces the rest of your old one, including any byes.\n\n"
            "Your next matches are on your home page.",
            [p for m in new for p in (m.player1_id, m.player2_id)],
        )


@router.post("/schedule-round-robin/", response_model=list[Match])
def schedule_round_robin(
    body: ScheduleInput,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    from models import Session as SessionModel

    seed = random.randrange(2**31) if body.seed is None else body.seed
    plan = _plan_schedule(session, body, seed)
    if body.fingerprint is not None and body.fingerprint != plan.fingerprint():
        raise HTTPException(
            status_code=409,
            detail="The players or matches changed since this preview, so nothing was scheduled. "
                   "Shuffle to see a new one.",
        )

    for m in plan.voided_byes:
        unmake_bye(m)
    # Soft-delete, because chat messages still point at these matches
    for m in plan.replaced:
        m.deleted = True
    # Undoing a forfeit must not bring back byes from the old schedule
    for m in [*plan.replaced, *plan.forfeited_byes]:
        m.forfeited_by_player_id = None
        m.no_show_strike_id = None

    session.add_all([*plan.voided_byes, *plan.replaced, *plan.forfeited_byes, *plan.new])
    playing = {p for m in plan.new for p in (m.player1_id, m.player2_id)} - {None}
    tie_to_session(session, body.session_id, playing)
    _announce_new_schedule(session, plan)
    session.commit()
    if body.send_email:
        league_session = session.get(SessionModel, body.session_id)
        emails = write_schedules(session, league_session, plan.new, plan.replaced)
        background_tasks.add_task(send_schedules, emails)
    for match in plan.new:
        session.refresh(match)
    return plan.new


@router.post("/", response_model=Match)
def create_match(match: Match, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    set_match_weights(session, match)
    if match.session_id is not None:
        tie_to_session(session, match.session_id, {match.player1_id, match.player2_id} - {None})
    session.commit()
    session.refresh(match)
    return match


@router.put("/{match_id}/", response_model=Match)
def update_match(match_id: int, games: list[GameInput], session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    # Lock the match row so a repeated request cannot score it twice
    db_match = session.exec(
        select(Match).where(Match.match_id == match_id).with_for_update()
    ).first()
    if not db_match or db_match.deleted:
        raise HTTPException(status_code=404, detail="Match not found")
    if db_match.completed:
        raise HTTPException(status_code=400, detail="Match is already completed; rescore it instead")

    _validate_participants(games, db_match)
    _validate_balls(games, db_match)
    _validate_games_for_race(games, db_match.race)

    from utils import calculate_rating_change, get_player_weight

    player1 = session.get(Player, db_match.player1_id)
    player2 = session.get(Player, db_match.player2_id)
    db_match.player1_rating = player1.rating if player1 else db_match.player1_rating
    db_match.player2_rating = player2.rating if player2 else db_match.player2_rating

    for game_input in games:
        winner = session.get(Player, game_input.winner_id)
        loser = session.get(Player, game_input.loser_id)

        winner_change, loser_change = calculate_rating_change(
            winner.games_played,
            loser.games_played,
            game_input.balls_remaining,
            get_player_weight(db_match, game_input.loser_id),
        )

        session.add(Game(
            match_id=match_id,
            winner_id=game_input.winner_id,
            loser_id=game_input.loser_id,
            winner_rating=winner.rating,
            loser_rating=loser.rating,
            winner_rating_change=winner_change,
            loser_rating_change=loser_change,
            balls_remaining=game_input.balls_remaining,
            played_date=datetime.now(),
        ))

        winner.rating += winner_change
        loser.rating += loser_change
        winner.games_played += 1
        loser.games_played += 1

    # Determine match winner by counting game wins
    game_wins: dict[int, int] = {}
    for game_input in games:
        game_wins[game_input.winner_id] = game_wins.get(game_input.winner_id, 0) + 1
    if game_wins:
        db_match.winner_id = max(game_wins, key=game_wins.get)
        db_match.loser_id = (
            db_match.player2_id if db_match.winner_id == db_match.player1_id else db_match.player1_id
        )

    db_match.completed = True
    db_match.incompleted = False
    session.add(db_match)

    refresh_upcoming_matches(session, [db_match.player1_id, db_match.player2_id])

    session.commit()
    session.refresh(db_match)
    return db_match


@router.put("/{match_id}/rescore/", response_model=Match)
def rescore_match(match_id: int, games: list[GameInput], session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    db_match = session.get(Match, match_id)
    if not db_match or db_match.deleted:
        raise HTTPException(status_code=404, detail="Match not found")
    if not db_match.completed:
        raise HTTPException(status_code=400, detail="Match is not completed; use the regular scoring endpoint")

    _validate_participants(games, db_match)
    _validate_balls(games, db_match)
    _validate_games_for_race(games, db_match.race)

    from utils import calculate_rating_change, get_player_weight

    # Get existing games for this match ordered by game_id
    old_games = session.exec(select(Game).where(Game.match_id == match_id).order_by(Game.game_id)).all()
    if not old_games:
        raise HTTPException(status_code=400, detail="No games found for this match")

    # Use the earliest played_date so rescored games keep their original timestamp
    original_played_date = min(g.played_date for g in old_games)

    # Collect the two match players
    match_player_ids = {db_match.player1_id, db_match.player2_id}

    # Find all subsequent games (any match) involving either player, ordered chronologically
    subsequent_games = session.exec(
        select(Game)
        .where(Game.match_id != match_id)
        .where(Game.played_date > original_played_date)
        .where(or_(Game.winner_id.in_(match_player_ids), Game.loser_id.in_(match_player_ids)))
        .order_by(Game.played_date, Game.game_id)
    ).all()

    # Take back the two players' rating changes from those games. Their opponents' don't depend on
    # this match, so they stay as they are.
    for g in subsequent_games:
        if g.winner_id in match_player_ids:
            winner = session.get(Player, g.winner_id)
            winner.rating -= g.winner_rating_change
            winner.games_played -= 1
        if g.loser_id in match_player_ids:
            loser = session.get(Player, g.loser_id)
            loser.rating -= g.loser_rating_change
            loser.games_played -= 1

    # Reverse this match's games (reverse order)
    for g in reversed(old_games):
        winner = session.get(Player, g.winner_id)
        loser = session.get(Player, g.loser_id)
        winner.rating -= g.winner_rating_change
        loser.rating -= g.loser_rating_change
        winner.games_played -= 1
        loser.games_played -= 1
        session.delete(g)

    # Apply new games
    for game_input in games:
        winner = session.get(Player, game_input.winner_id)
        loser = session.get(Player, game_input.loser_id)

        winner_change, loser_change = calculate_rating_change(
            winner.games_played,
            loser.games_played,
            game_input.balls_remaining,
            get_player_weight(db_match, game_input.loser_id),
        )

        session.add(Game(
            match_id=match_id,
            winner_id=game_input.winner_id,
            loser_id=game_input.loser_id,
            winner_rating=winner.rating,
            loser_rating=loser.rating,
            winner_rating_change=winner_change,
            loser_rating_change=loser_change,
            balls_remaining=game_input.balls_remaining,
            played_date=original_played_date,
        ))

        winner.rating += winner_change
        loser.rating += loser_change
        winner.games_played += 1
        loser.games_played += 1

    # Update match winner/loser
    game_wins: dict[int, int] = {}
    for game_input in games:
        game_wins[game_input.winner_id] = game_wins.get(game_input.winner_id, 0) + 1
    if game_wins:
        db_match.winner_id = max(game_wins, key=game_wins.get)
        db_match.loser_id = (
            db_match.player2_id if db_match.winner_id == db_match.player1_id else db_match.player1_id
        )

    session.add(db_match)

    # Work out the two players' rating changes from those games again
    for g in subsequent_games:
        winner = session.get(Player, g.winner_id)
        loser = session.get(Player, g.loser_id)

        winner_change, loser_change = calculate_rating_change(
            winner.games_played,
            loser.games_played,
            g.balls_remaining,
            get_player_weight(session.get(Match, g.match_id), g.loser_id),
        )

        if g.winner_id in match_player_ids:
            g.winner_rating = winner.rating
            g.winner_rating_change = winner_change
            winner.rating += winner_change
            winner.games_played += 1
        if g.loser_id in match_player_ids:
            g.loser_rating = loser.rating
            g.loser_rating_change = loser_change
            loser.rating += loser_change
            loser.games_played += 1

        session.add(g)

    refresh_upcoming_matches(session, match_player_ids)

    session.commit()
    session.refresh(db_match)
    return db_match


@router.patch("/{match_id}/incompleted/", response_model=Match)
def mark_incompleted(match_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    # Locked, so that a score being entered right now isn't thrown away
    db_match = session.exec(
        select(Match).where(Match.match_id == match_id).with_for_update()
    ).first()
    if not db_match or db_match.deleted:
        raise HTTPException(status_code=404, detail="Match not found")
    if db_match.completed:
        raise HTTPException(status_code=400, detail="Cannot mark a completed match as incompleted")
    # It would throw the scores away. Voiding a match when settling it keeps them instead.
    if db_match.score_status is not None:
        raise HTTPException(
            status_code=400,
            detail="A score has been entered for this match. Settle the score or void it instead.",
        )
    db_match.incompleted = True
    session.add(db_match)
    session.commit()
    session.refresh(db_match)
    return db_match


def _validate_participants(games: list[GameInput], db_match: Match) -> None:
    """Raise HTTPException unless every game is between the match's two players."""
    valid_player_ids = {db_match.player1_id, db_match.player2_id}
    for g in games:
        if g.winner_id not in valid_player_ids or g.loser_id not in valid_player_ids:
            raise HTTPException(status_code=400, detail="Game player IDs must match match participants")
        if g.winner_id == g.loser_id:
            raise HTTPException(status_code=400, detail="Winner and loser cannot be the same player")


def _validate_balls(games: list[GameInput], db_match: Match) -> None:
    """Raise HTTPException if a loser would end up below the lowest score."""
    weights = {
        db_match.player1_id: db_match.player1_weight,
        db_match.player2_id: db_match.player2_weight or 0,
    }
    for g in games:
        if g.balls_remaining > weights[g.loser_id] - LOWEST_SCORE:
            raise HTTPException(status_code=400, detail=f"Scores can't be below {LOWEST_SCORE}")


def _validate_games_for_race(games: list[GameInput], race: int) -> None:
    """Raise HTTPException if the submitted games don't form a valid race-to-N result."""
    if not games:
        raise HTTPException(status_code=400, detail="At least one game is required")

    wins: dict[int, int] = {}
    for g in games:
        wins[g.winner_id] = wins.get(g.winner_id, 0) + 1

    winner_id = max(wins, key=wins.get)
    winner_wins = wins[winner_id]
    loser_wins = sum(w for pid, w in wins.items() if pid != winner_id)

    if winner_wins != race:
        raise HTTPException(
            status_code=400,
            detail=f"Winner must have exactly {race} wins for a race to {race} (got {winner_wins})",
        )
    if loser_wins >= race:
        raise HTTPException(
            status_code=400,
            detail=f"Loser cannot have {race} or more wins in a race to {race}",
        )


@router.get("/{match_id}/score/", response_model=ScoreSubmissionResponse)
def get_match_score(
    match_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    if not user.player_id:
        raise HTTPException(status_code=403, detail="No player linked to this account")

    submissions = session.exec(
        select(MatchScoreSubmission).where(MatchScoreSubmission.match_id == match_id)
    ).all()

    my_sub = next((s for s in submissions if s.submitted_by_player_id == user.player_id), None)
    opp_sub = next((s for s in submissions if s.submitted_by_player_id != user.player_id), None)

    if my_sub is not None:
        # Kept back if an admin used the opponent's score, until the match is complete
        reveal_opponent = my_sub.status in ("confirmed", "needs_review", "disputed")
    else:
        # So this player can check the score and accept it. Only for the match's own players.
        db_match = session.get(Match, match_id)
        reveal_opponent = (
            opp_sub is not None
            and opp_sub.status == "pending"
            and user.player_id in (db_match.player1_id, db_match.player2_id)
        )

    return ScoreSubmissionResponse(
        my_submission=my_sub,
        opponent_submitted=opp_sub is not None,
        opponent_submission=opp_sub if reveal_opponent else None,
    )


@router.get("/{match_id}/submissions/", response_model=list[MatchScoreSubmission])
def get_score_submissions(
    match_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Both players' submitted scores, so an admin can settle a dispute."""
    return session.exec(
        select(MatchScoreSubmission)
        .where(MatchScoreSubmission.match_id == match_id)
        .order_by(MatchScoreSubmission.submission_id)
    ).all()


@router.put("/{match_id}/submissions/{submission_id}/accept/", response_model=Match)
def accept_score_submission(
    match_id: int,
    submission_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Confirm one player's scores. The match then waits for dues as usual."""
    db_match = _lock_unsettled_match(session, match_id)
    accept_submission(session, db_match, submission_id)
    session.commit()
    session.refresh(db_match)
    return db_match


class DisputeResolution(SQLModel):
    # The player's score to use, or None to void the match
    submission_id: int | None = None
    # Players to give a strike, if it looks like one of them cheated
    strike_player_ids: list[int] = []


@router.post("/{match_id}/resolve/", response_model=Match)
def resolve_dispute(
    match_id: int,
    body: DisputeResolution,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    admin: User = Depends(require_admin),
):
    """Settle a score the players couldn't agree on: use one player's score or void the match,
    and give either player a strike."""
    db_match = _lock_unsettled_match(session, match_id)
    if not set(body.strike_player_ids) <= {db_match.player1_id, db_match.player2_id}:
        raise HTTPException(status_code=400, detail="Only the match's players can get a strike")

    if body.submission_id is not None:
        accept_submission(session, db_match, body.submission_id)
    else:
        void_match(session, db_match)

    # Settled by the admin, so it counts as a dispute even if it hadn't reached them yet. So does
    # voiding a match that only one player had scored.
    voided = body.submission_id is None
    if db_match.disputed_at is None and (voided or db_match.mismatched_at is not None):
        db_match.disputed_at = datetime.utcnow()
    db_match.dispute_outcome = "admin"
    session.add(db_match)
    if voided:
        bye_if_out(session, db_match)

    outbox = Outbox()
    for player_id in set(body.strike_player_ids):
        give_strike(
            session,
            player_id,
            reason=f"Score dispute in match #{match_id}",
            outbox=outbox,
            match_id=match_id,
            by_user_id=admin.user_id,
        )

    session.commit()
    background_tasks.add_task(outbox.send)
    session.refresh(db_match)
    return db_match


def _lock_unsettled_match(session: Session, match_id: int) -> Match:
    """The match, locked for update, if it has two players and no confirmed score yet."""
    db_match = session.exec(
        select(Match).where(Match.match_id == match_id).with_for_update()
    ).first()
    if not db_match or db_match.deleted:
        raise HTTPException(status_code=404, detail="Match not found")
    if db_match.is_bye and db_match.no_show_strike_id is not None:
        raise HTTPException(
            status_code=400,
            detail="This match is now a bye because a player missed it. "
            "Remove the strike they got for it first to bring it back.",
        )
    if db_match.is_bye:
        opl_session = session.get(Session, db_match.session_id) if db_match.session_id else None
        ended = opl_session is not None and not opl_session.active
        raise HTTPException(
            status_code=400,
            detail="This match is now a bye because a player forfeited. "
            + ("Make the session active again, then remove" if ended else "Remove")
            + " one of their strikes first to bring it back.",
        )
    if db_match.completed or db_match.score_status == "confirmed":
        raise HTTPException(status_code=400, detail="This match already has a confirmed score")
    return db_match


def _complete_if_dues_settled(db_match: Match, session: Session) -> None:
    """Complete a match with a confirmed score, unless it is still waiting for dues."""
    from routers.payment import _both_players_paid, _complete_match_from_submission

    opl_session = session.get(Session, db_match.session_id) if db_match.session_id else None
    no_dues = opl_session is not None and opl_session.dues == 0
    if not no_dues:
        use_buy_ins(session, db_match)
    if no_dues or _both_players_paid(db_match, session):
        _complete_match_from_submission(db_match.match_id, db_match, session)


def _lock_match_to_score(session: Session, match_id: int, user: User) -> Match:
    """The match, locked so that two players can't score it at once, if this player still can."""
    db_match = session.exec(
        select(Match).where(Match.match_id == match_id).with_for_update()
    ).first()
    if not db_match or db_match.deleted:
        raise HTTPException(status_code=404, detail="Match not found")
    if db_match.completed:
        raise HTTPException(status_code=400, detail="Match is already completed")
    if db_match.is_bye:
        raise HTTPException(status_code=400, detail="Cannot score a bye match")
    if not user.player_id:
        raise HTTPException(status_code=403, detail="No player linked to this account")
    if user.player_id not in (db_match.player1_id, db_match.player2_id):
        raise HTTPException(status_code=403, detail="You are not a participant in this match")
    if db_match.score_status in ("confirmed", "disputed"):
        raise HTTPException(status_code=400, detail=f"Score is already {db_match.score_status}")
    if db_match.incompleted:
        raise HTTPException(status_code=400, detail="This match was marked as not played")
    return db_match


@router.post("/{match_id}/score/{submission_id}/accept/", response_model=ScoreSubmissionResponse)
def accept_opponents_score(
    match_id: int,
    submission_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Agree to the score the opponent sent, instead of entering the same one.

    This also works after the match week, when a new score can't be sent anymore.
    """
    db_match = _lock_match_to_score(session, match_id, user)
    submissions = session.exec(
        select(MatchScoreSubmission).where(MatchScoreSubmission.match_id == match_id)
    ).all()
    mine = next((s for s in submissions if s.submitted_by_player_id == user.player_id), None)
    theirs = next((s for s in submissions if s.submitted_by_player_id != user.player_id), None)

    if theirs is None:
        raise HTTPException(status_code=404, detail="Your opponent hasn't sent a score yet")
    # Sending a score again gives it a new ID, so this is never one the player hasn't seen.
    # (Local SQLite can reuse the ID of the newest one. Postgres can't.)
    if theirs.submission_id != submission_id:
        raise HTTPException(
            status_code=409, detail="Your opponent changed their score. Please check it again."
        )

    # Saved as this player's own score too, as if they had entered the same games
    if mine:
        session.delete(mine)
        session.flush()
    mine = MatchScoreSubmission(
        match_id=match_id,
        submitted_by_player_id=user.player_id,
        games_json=theirs.games_json,
        status="confirmed",
    )
    theirs.status = "confirmed"
    db_match.score_status = "confirmed"
    session.add_all([mine, theirs, db_match])
    session.flush()
    _complete_if_dues_settled(db_match, session)

    session.commit()
    session.refresh(mine)
    session.refresh(theirs)
    return ScoreSubmissionResponse(
        my_submission=mine, opponent_submitted=True, opponent_submission=theirs
    )


@router.post("/{match_id}/score/", response_model=ScoreSubmissionResponse)
def submit_match_score(
    match_id: int,
    games: list[GameInput],
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    db_match = _lock_match_to_score(session, match_id, user)

    # Enforce scoring window: Mon–Sun of the match week. Scores that don't match can still be
    # corrected after it, until they're settled by the rules.
    if db_match.score_status != "needs_review" and not is_match_week(db_match.scheduled_date):
        week_start, week_end = match_week_bounds(db_match.scheduled_date)
        raise HTTPException(
            status_code=400,
            detail=f"Match scoring is only available during the week of the match "
                   f"({week_start.date()} – {week_end.date()})",
        )

    _validate_participants(games, db_match)
    _validate_balls(games, db_match)
    _validate_games_for_race(games, db_match.race)

    # Replace this player's prior submission if one exists
    existing_mine = session.exec(
        select(MatchScoreSubmission)
        .where(MatchScoreSubmission.match_id == match_id)
        .where(MatchScoreSubmission.submitted_by_player_id == user.player_id)
    ).first()
    previous = []
    if existing_mine:
        previous = json.loads(existing_mine.games_json)
        session.delete(existing_mine)
        session.flush()

    opp_player_id = (
        db_match.player2_id if user.player_id == db_match.player1_id else db_match.player1_id
    )
    opp_sub = session.exec(
        select(MatchScoreSubmission)
        .where(MatchScoreSubmission.match_id == match_id)
        .where(MatchScoreSubmission.submitted_by_player_id == opp_player_id)
    ).first()

    demo_mode = os.environ.get("DEMO_MODE") == "true" or os.environ.get("AUTO_CONFIRM_SCORES") == "true"

    new_sub = MatchScoreSubmission(
        match_id=match_id,
        submitted_by_player_id=user.player_id,
        games_json=json.dumps([g.model_dump() for g in games]),
        status="pending",
    )
    session.add(new_sub)
    session.flush()

    if demo_mode or (opp_sub and _games_match(games, json.loads(opp_sub.games_json))):
        # Auto-confirm: scores match (or demo mode)
        new_sub.status = "confirmed"
        db_match.score_status = "confirmed"
        if opp_sub:
            opp_sub.status = "confirmed"
            session.add(opp_sub)
        session.add(db_match)
        _complete_if_dues_settled(db_match, session)

    elif opp_sub:
        # Both submitted but scores differ — flag for review
        # The players have a day from the first mismatch, so resubmitting can't put it off
        if db_match.mismatched_at is None:
            db_match.mismatched_at = datetime.utcnow()
        review_time = db_match.mismatched_at
        new_sub.status = "needs_review"
        new_sub.needs_review_since = review_time
        opp_sub.status = "needs_review"
        opp_sub.needs_review_since = review_time
        # After the first time, only when a change means the match would now be voided, with
        # strikes. The deadline stays the same, so the opponent may not have long.
        theirs = json.loads(opp_sub.games_json)
        if db_match.score_status != "needs_review":
            _email_score_mismatch(db_match, session, background_tasks)
        elif would_be_voided([g.model_dump() for g in games], theirs) and not would_be_voided(
            previous, theirs
        ):
            _email_score_mismatch(db_match, session, background_tasks, changed_by=user.player_id)
        db_match.score_status = "needs_review"
        session.add(opp_sub)
        session.add(db_match)
        _notify_score_mismatch(db_match, session)

    else:
        # First submission — mark match as pending so the profile icon updates
        db_match.score_status = "pending"
        session.add(db_match)

    session.commit()
    session.refresh(new_sub)
    if opp_sub:
        session.refresh(opp_sub)

    reveal_opponent = opp_sub is not None and new_sub.status in ("confirmed", "needs_review", "disputed")
    return ScoreSubmissionResponse(
        my_submission=new_sub,
        opponent_submitted=opp_sub is not None,
        opponent_submission=opp_sub if reveal_opponent else None,
    )


def _games_match(games: list[GameInput], other: list[dict]) -> bool:
    """Return True if both lists represent identical game results."""
    if len(games) != len(other):
        return False
    for g, o in zip(games, other):
        if g.winner_id != o["winner_id"] or g.balls_remaining != o["balls_remaining"]:
            return False
    return True


def _email_score_mismatch(
    db_match: Match,
    session: Session,
    background_tasks: BackgroundTasks,
    changed_by: int | None = None,
) -> None:
    """Email both players, unless they turned emails off, that their scores don't match.

    With changed_by, that player changed their score since, so only their opponent is told, and
    not again for a while, so that changing it back and forth can't send a pile of emails.
    """
    if not player_emails_enabled():
        return

    hours_left = None
    if changed_by is not None:
        now = datetime.utcnow()
        last = db_match.mismatch_emailed_at
        if last is not None and now - last < MISMATCH_EMAIL_INTERVAL:
            return
        db_match.mismatch_emailed_at = now
        waited = now - db_match.mismatched_at
        hours_left = max(0, 24 - math.ceil(waited / timedelta(hours=1)))

    player1 = session.get(Player, db_match.player1_id)
    player2 = session.get(Player, db_match.player2_id)
    for player, opponent in ((player1, player2), (player2, player1)):
        wants_it = player.email_notifications and player.email and not player.deleted
        if wants_it and player.player_id != changed_by:
            background_tasks.add_task(
                _try_send_score_mismatch,
                player.email,
                player.player_id,
                player.first_name,
                f"{opponent.first_name} {opponent.last_name}",
                db_match.match_id,
                hours_left,
            )


async def _try_send_score_mismatch(
    player_email: str,
    player_id: int,
    player_name: str,
    opponent_name: str,
    match_id: int,
    hours_left: int | None,
) -> None:
    try:
        await send_score_mismatch(
            player_email, player_id, player_name, opponent_name, match_id, hours_left
        )
    except Exception:  # one failed email must not stop the other player's
        logger.exception("Score mismatch email failed for match %s", match_id)


def _notify_score_mismatch(db_match: Match, session: Session) -> None:
    """Send an in-app message to both players when their submitted scores don't match."""
    from models.user import User as UserModel

    player1 = session.get(Player, db_match.player1_id)
    player2 = session.get(Player, db_match.player2_id)
    p1_name = f"{player1.first_name} {player1.last_name}" if player1 else f"Player {db_match.player1_id}"
    p2_name = f"{player2.first_name} {player2.last_name}" if player2 else f"Player {db_match.player2_id}"

    admin_user = session.exec(select(UserModel).where(UserModel.is_admin == True)).first()  # noqa: E712
    if not admin_user:
        return

    msg = Message(
        subject=f"Score Mismatch – Match #{db_match.match_id}",
        body=(
            f"The scores submitted by {plain(p1_name)} and {plain(p2_name)} for Match #{db_match.match_id} "
            f"don't match.\n\n"
            f"Please open the scoring page to review the difference and resubmit. "
            f"If it isn't sorted out within 24 hours of when they first didn't match:\n\n"
            f"- If you only disagree on how many balls were left in one game, the closer score is used.\n"
            f"- If you disagree on who won one game, the match is voided and you both get a strike.\n"
            f"- Anything else goes to the league admin."
        ),
        sender_id=admin_user.user_id,
        recipient_type="player",
    )
    session.add(msg)
    session.flush()

    for pid in (db_match.player1_id, db_match.player2_id):
        if pid:
            session.add(MessageRecipient(message_id=msg.message_id, player_id=pid))


@router.delete("/{match_id}/")
def delete_match(match_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    """Delete a match nobody has played or paid for."""
    db_match = session.exec(
        select(Match).where(Match.match_id == match_id).with_for_update()
    ).first()
    if not db_match or db_match.deleted:
        raise HTTPException(status_code=404, detail="Match not found")
    # A played match also changed its players' ratings
    if db_match.completed:
        raise HTTPException(
            status_code=400,
            detail="This match has been played, so it can't be deleted. "
            "If the score is wrong, edit it instead.",
        )
    if db_match.score_status == "confirmed":
        raise HTTPException(
            status_code=400,
            detail="The players agreed on a score for this match, so it can't be deleted.",
        )
    if session.exec(select(Payment).where(Payment.match_id == match_id)).first():
        raise HTTPException(
            status_code=400,
            detail="Dues have been paid for this match, so it can't be deleted.",
        )
    db_match.deleted = True
    session.add(db_match)
    session.commit()
    return {"ok": True}
