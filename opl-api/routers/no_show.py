"""Matches a player didn't answer about or show up for: the other one reports it, and the admin
decides."""

from datetime import datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlmodel import Session, and_, or_, select

from models import Match, MatchScoreSubmission, NoShowReport, Player, User
from models import Session as LeagueSession
from services.auth import get_current_user, require_admin
from services.conduct import Outbox, full_name, give_no_show, post_message
from services.database import get_session
from services.email_service import UI_URL
from services.plain_text import plain
from services.scoring import league_now, match_week_bounds, week_has_started

router = APIRouter(prefix='/no-shows')


class NoShowInput(BaseModel):
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ''


class NoShowDecision(BaseModel):
    # "no_show" gives the absent player a strike and the other one a bye. "not_played" means
    # neither of them tried. "dismissed" leaves the match as it is.
    outcome: Literal['no_show', 'not_played', 'dismissed']
    absent_player_id: int | None = None


class ReportOut(BaseModel):
    reporter_id: int
    note: str
    created_at: datetime


class NoShowCase(BaseModel):
    match: Match
    # One, or two when they each blame the other
    reports: list[ReportOut]


# A score they agree on, or both sent, means they played
UNPLAYED = (
    Match.deleted == False,  # noqa: E712
    Match.completed == False,  # noqa: E712
    Match.incompleted == False,  # noqa: E712
    Match.is_bye == False,  # noqa: E712
    or_(Match.score_status.is_(None), Match.score_status == 'pending'),
)


def _lock_unplayed_match(session: Session, match_id: int, allow_pending: bool = False) -> Match:
    """The match, locked, if it can still turn out to be a no-show. A score only one player has
    sent doesn't have to stand in the way, or the one who didn't show up could send one."""
    match = session.exec(
        select(Match).where(Match.match_id == match_id).with_for_update()
    ).first()
    if not match or match.deleted:
        raise HTTPException(status_code=404, detail='Match not found')
    if match.is_bye:
        raise HTTPException(status_code=400, detail='This match is a bye')
    has_score = match.score_status is not None and not (
        allow_pending and match.score_status == 'pending'
    )
    if match.completed or has_score:
        raise HTTPException(status_code=400, detail='A score has been entered for this match')
    if match.incompleted:
        raise HTTPException(status_code=400, detail='This match was marked as not played')
    return match


def _can_report(match: Match) -> bool:
    """From the start of the match's week until the end of the Monday after it, so there's still
    time after a no-show on a Sunday night."""
    start, end = match_week_bounds(match.scheduled_date)
    return start <= league_now() <= end + timedelta(days=1)


def _week(match: Match) -> str:
    start, _ = match_week_bounds(match.scheduled_date)
    return f'the week of {start:%B} {start.day}'


@router.get('/', response_model=list[NoShowCase])
def get_open_reports(
    session: Session = Depends(get_session), _admin: User = Depends(require_admin)
):
    """Matches with a report the admin hasn't decided on yet, oldest first."""
    rows = session.exec(
        select(NoShowReport, Match)
        .join(Match, Match.match_id == NoShowReport.match_id)
        .where(NoShowReport.resolved_at.is_(None), *UNPLAYED)
        .order_by(NoShowReport.created_at, NoShowReport.report_id)
    ).all()
    cases: dict[int, NoShowCase] = {}
    for report, match in rows:
        case = cases.setdefault(match.match_id, NoShowCase(match=match, reports=[]))
        case.reports.append(ReportOut(**report.model_dump()))
    return list(cases.values())


@router.get('/not-played/', response_model=list[Match])
def get_matches_not_played(
    session: Session = Depends(get_session), _admin: User = Depends(require_admin)
):
    """Matches in active sessions whose week is over without a score they both accept, oldest first.

    They show once players can't report a no-show anymore, and not while the admin has a report to
    decide on.
    """
    # A week and a day after the start of the match's week
    last_week, _ = match_week_bounds(league_now() - timedelta(days=8))
    reported = select(NoShowReport.match_id).where(NoShowReport.resolved_at.is_(None))
    left = select(Player.player_id).where(Player.deleted)
    return session.exec(
        select(Match)
        .join(LeagueSession, LeagueSession.session_id == Match.session_id)
        .where(
            LeagueSession.active,
            LeagueSession.deleted == False,  # noqa: E712
            *UNPLAYED,
            Match.scheduled_date < last_week + timedelta(weeks=1),
            Match.match_id.not_in(reported),
            # One with a score that a player left behind is with the scores to settle
            or_(
                Match.score_status.is_(None),
                and_(Match.player1_id.not_in(left), Match.player2_id.not_in(left)),
            ),
        )
        .order_by(Match.scheduled_date, Match.match_id)
    ).all()


@router.get('/mine/', response_model=list[int])
def get_my_reports(
    session: Session = Depends(get_session), user: User = Depends(get_current_user)
):
    """The matches the player has reported that the admin hasn't decided on yet."""
    return session.exec(
        select(NoShowReport.match_id).where(
            NoShowReport.reporter_id == user.player_id, NoShowReport.resolved_at.is_(None)
        )
    ).all()


@router.post('/{match_id}/', response_model=ReportOut)
def report_no_show(
    match_id: int,
    body: NoShowInput,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """A player says their opponent didn't answer or show up."""
    match = _lock_unplayed_match(session, match_id)
    if user.player_id is None or user.player_id not in (match.player1_id, match.player2_id):
        raise HTTPException(status_code=403, detail='You are not a player in this match')
    if not _can_report(match):
        raise HTTPException(
            status_code=400,
            detail='You can only report this from the week of the match until the end of the '
            'following Monday. Message the league admin instead.',
        )

    report = session.exec(
        select(NoShowReport).where(
            NoShowReport.match_id == match_id, NoShowReport.reporter_id == user.player_id
        )
    ).first()
    if report and report.resolved_at is None:
        raise HTTPException(status_code=400, detail="You've already reported this match")
    # They can report it again if the admin left the match open
    report = report or NoShowReport(match_id=match_id, reporter_id=user.player_id)
    report.note = body.note
    report.created_at = datetime.utcnow()
    report.resolved_at = None
    session.add(report)

    other_id = match.player2_id if user.player_id == match.player1_id else match.player1_id
    reporter, other = session.get(Player, user.player_id), session.get(Player, other_id)
    outbox = Outbox()
    outbox.email_admins(
        session,
        f"{full_name(other)} didn't answer or show up - CSOPL",
        f"{plain(full_name(reporter))} says {plain(full_name(other))} didn't answer or show up for "
        f'their match {_week(match)}.'
        + (f'\n\nThey wrote: {plain(body.note)}' if body.note else '')
        + f'\n\n[Read the Chat and Decide]({UI_URL}/dashboard)',
    )
    session.commit()
    background_tasks.add_task(outbox.send)
    session.refresh(report)
    return ReportOut(**report.model_dump())


@router.post('/{match_id}/settle/', response_model=Match)
def settle_no_show(
    match_id: int,
    body: NoShowDecision,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    admin: User = Depends(require_admin),
):
    """The admin decides who missed a match. It works without a report too."""
    match = _lock_unplayed_match(session, match_id, allow_pending=True)
    players = (match.player1_id, match.player2_id)
    outbox = Outbox()
    reports = session.exec(
        select(NoShowReport).where(
            NoShowReport.match_id == match_id, NoShowReport.resolved_at.is_(None)
        )
    ).all()

    if body.outcome != 'dismissed' and not week_has_started(match.scheduled_date):
        raise HTTPException(status_code=400, detail="This match's week hasn't started yet")
    if body.outcome == 'no_show' and body.absent_player_id not in players:
        raise HTTPException(status_code=400, detail='Choose which player missed the match')
    if body.outcome != 'dismissed' and match.score_status is not None:
        # The match wasn't played, so the score goes. If the match comes back, it starts over.
        for submission in session.exec(
            select(MatchScoreSubmission).where(MatchScoreSubmission.match_id == match_id)
        ):
            session.delete(submission)
        match.score_status = None
        session.flush()

    if body.outcome == 'no_show':
        [present_id] = [p for p in players if p != body.absent_player_id]
        absent, present = session.get(Player, body.absent_player_id), session.get(Player, present_id)
        # Before the strike, so any warning it brings comes after this
        _notify(
            session,
            outbox,
            absent,
            'You got a strike for missing your match',
            f"You didn't answer or show up for your match with {plain(full_name(present))} "
            f'{_week(match)}, so they get a bye and you get a strike.\n\n'
            'Strikes last six months. A second one brings a warning, and a third forfeits the rest '
            'of the session.\n\nIf you think this is a mistake, message the league admin.',
        )
        _notify(
            session,
            outbox,
            present,
            f'You have a bye for your match with {full_name(absent)}',
            f"{plain(full_name(absent))} didn't answer or show up for your match {_week(match)}, "
            'so you get a bye. It counts for your average points per match.',
        )
        reason = f'Missed the match with {full_name(present)}, {_week(match)}'
        give_no_show(session, match, absent.player_id, reason, outbox, by_user_id=admin.user_id)
    elif body.outcome == 'not_played':
        match.incompleted = True
        for player_id, other_id in (players, players[::-1]):
            other = session.get(Player, other_id)
            _notify(
                session,
                outbox,
                session.get(Player, player_id),
                f"Your match with {full_name(other)} doesn't count",
                f'Your match with {plain(full_name(other))} {_week(match)} was marked as not '
                "played, so it doesn't count for either of you. Nobody gets a strike."
                '\n\nIf you think this is a mistake, message the league admin.',
            )
    else:
        for report in reports:
            [other_id] = [p for p in players if p != report.reporter_id]
            other = session.get(Player, other_id)
            _notify(
                session,
                outbox,
                session.get(Player, report.reporter_id),
                f'Your match with {full_name(other)} is still on',
                f'The admin read your report about {plain(full_name(other))} and left the match '
                'open. If you have questions, message the league admin.',
            )

    for report in reports:
        report.resolved_at = datetime.utcnow()
        session.add(report)
    session.add(match)
    session.commit()
    background_tasks.add_task(outbox.send)
    session.refresh(match)
    return match


def _notify(session: Session, outbox: Outbox, player: Player, subject: str, text: str) -> None:
    """Tell a player what the admin decided, in the app and by email."""
    body = f'Hi {plain(player.first_name)},\n\n{text}'
    post_message(session, subject, body, [player.player_id])
    outbox.email_player(
        player, f'{subject} - CSOPL', body + f'\n\n[Open the App]({UI_URL})\n\n— CSOPL'
    )
