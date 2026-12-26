
from datetime import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AfterValidator, BaseModel, Field
from pydantic_core import PydanticCustomError
from sqlalchemy import func
from sqlmodel import Session as DBSession
from sqlmodel import select

from models import Division, DivisionPlayer, Forfeit, Match, Player, Session, SessionDivision, User
from models.session import SessionResponse
from services.auth import get_current_user, require_admin
from services.buy_ins import bought_in, tie_to_session
from services.conduct import resume_session
from services.database import get_session
from services.scoring import (
    delete_unplayed_matches,
    get_started_matches,
    league_now,
    match_week_bounds,
)
from services.standings import get_counted_byes, get_standings


def _parse_match_time(value: str | None) -> str | None:
    """HH:MM, or None when it's empty: there's no specific time."""
    if not value:
        return None
    try:
        return time.fromisoformat(value).strftime("%H:%M")
    except ValueError:
        raise PydanticCustomError(
            "match_time", "Enter the match time as hours and minutes, like 19:00"
        ) from None


MatchTime = Annotated[str | None, AfterValidator(_parse_match_time)]


class SessionCreate(BaseModel):
    name: str
    match_time: MatchTime = None
    dues: int = Field(default=10, ge=0)
    active: bool = True
    division_ids: list[int] = []


class SessionUpdate(BaseModel):
    name: str
    match_time: MatchTime
    dues: int = Field(default=10, ge=0)
    active: bool
    # None leaves them as they are
    division_ids: list[int] | None = None
    update_existing_matches: bool = False


class SessionStanding(BaseModel):
    player_id: int
    first_name: str
    last_name: str
    score: int
    # Matches, not games
    wins: int
    losses: int
    byes: int
    bye_points: int


class DivisionStandings(BaseModel):
    division_id: int
    division_name: str
    # Best first
    standings: list[SessionStanding]


class UnscheduledPlayers(BaseModel):
    """Players in a division with no matches left, when the others there still have some."""

    session_id: int
    session_name: str
    division_id: int
    division_name: str
    player_names: list[str]


router = APIRouter(
    prefix="/sessions"
)


def _build_session_responses(session: DBSession, sessions: list[Session]) -> list[SessionResponse]:
    if not sessions:
        return []

    session_ids = [s.session_id for s in sessions]
    rows = session.exec(
        select(
            Match.session_id,
            func.min(Match.scheduled_date).label("start_date"),
            func.max(Match.scheduled_date).label("end_date"),
        )
        .where(Match.session_id.in_(session_ids), Match.deleted == False)  # noqa: E712
        .group_by(Match.session_id)
    ).all()
    date_map = {r.session_id: (str(r.start_date.date()), str(r.end_date.date())) for r in rows}

    division_ids: dict[int, list[int]] = {}
    for link in session.exec(
        select(SessionDivision)
        .join(Division, SessionDivision.division_id == Division.division_id)
        .where(SessionDivision.session_id.in_(session_ids), Division.deleted == False)  # noqa: E712
        .order_by(SessionDivision.division_id)
    ):
        division_ids.setdefault(link.session_id, []).append(link.division_id)

    return [
        SessionResponse(
            session_id=s.session_id,
            name=s.name,
            match_time=s.match_time,
            dues=s.dues,
            active=s.active,
            deleted=s.deleted,
            division_ids=division_ids.get(s.session_id, []),
            start_date=date_map.get(s.session_id, (None, None))[0],
            end_date=date_map.get(s.session_id, (None, None))[1],
        )
        for s in sessions
    ]


def _set_divisions(session: DBSession, session_id: int, division_ids: list[int]) -> None:
    """Change which divisions play in a session, dropping unplayed matches of removed ones."""
    links = {
        link.division_id: link
        for link in session.exec(
            select(SessionDivision).where(SessionDivision.session_id == session_id)
        )
    }
    added = set(division_ids) - links.keys()
    # A deleted division isn't listed, so leaving it out isn't a request to remove it
    removed = {
        division_id
        for division_id in links.keys() - set(division_ids)
        if not session.get(Division, division_id).deleted
    }

    for division_id in added:
        division = session.get(Division, division_id)
        if not division or division.deleted:
            raise HTTPException(status_code=404, detail="Division not found")

    matches = session.exec(
        select(Match).where(
            Match.session_id == session_id,
            Match.division_id.in_(removed),
            Match.deleted == False,  # noqa: E712
        )
    ).all()
    started = get_started_matches(session, matches)
    for match in matches:
        if match.match_id in started or (match.completed and not match.is_bye):
            name = session.get(Division, match.division_id).name
            raise HTTPException(
                status_code=409,
                detail=f"{name} has already played matches in this session, so it can't be removed",
            )

    for match in matches:
        match.deleted = True
        session.add(match)
    for division_id in removed:
        session.delete(links[division_id])
    for division_id in added:
        session.add(SessionDivision(session_id=session_id, division_id=division_id))


@router.get("/", response_model=list[SessionResponse])
def get_sessions(
    active: bool | None = None,
    include_deleted: bool = False,
    session: DBSession = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    """The league's sessions. Deleted ones can be included to describe the matches they left."""
    query = select(Session)
    if not include_deleted:
        query = query.where(Session.deleted == False)  # noqa: E712
    if active is not None:
        query = query.where(Session.active == active)
    sessions = session.exec(query).all()
    return _build_session_responses(session, list(sessions))


@router.get("/unscheduled/", response_model=list[UnscheduledPlayers])
def get_unscheduled_players(
    session: DBSession = Depends(get_session), _admin: User = Depends(require_admin)
):
    """Players who need a new schedule to get any matches: they joined after the last one was made,
    or came back after forfeiting. New players count once their buy-in is confirmed."""
    _, week_end = match_week_bounds(league_now())
    result = []
    for league_session in session.exec(
        select(Session)
        .where(Session.active, Session.deleted == False)  # noqa: E712
        .order_by(Session.session_id)
    ).all():
        session_id = league_session.session_id
        later = session.exec(
            select(Match).where(
                Match.session_id == session_id,
                Match.deleted == False,  # noqa: E712
                Match.scheduled_date > week_end,
            )
        ).all()
        out = select(Forfeit.player_id).where(
            Forfeit.session_id == session_id,
            Forfeit.reversed_at == None,  # noqa: E711
        )
        for division in session.exec(
            select(Division)
            .join(SessionDivision, SessionDivision.division_id == Division.division_id)
            .where(
                SessionDivision.session_id == session_id,
                Division.division_id.in_({m.division_id for m in later}),
                Division.active,
                Division.deleted == False,  # noqa: E712
            )
            .order_by(Division.division_id)
        ).all():
            scheduled = {
                p
                for m in later
                if m.division_id == division.division_id
                for p in (m.player1_id, m.player2_id)
            }
            players = session.exec(
                select(Player)
                .join(DivisionPlayer, DivisionPlayer.player_id == Player.player_id)
                .where(
                    DivisionPlayer.division_id == division.division_id,
                    Player.deleted == False,  # noqa: E712
                    Player.player_id.not_in(out),
                )
                .order_by(Player.first_name, Player.last_name, Player.player_id)
            ).all()
            if league_session.dues > 0:
                paid = bought_in(session, session_id)
                players = [p for p in players if p.player_id in paid]
            names = [
                f"{p.first_name} {p.last_name}" for p in players if p.player_id not in scheduled
            ]
            if names:
                result.append(
                    UnscheduledPlayers(
                        session_id=session_id,
                        session_name=league_session.name,
                        division_id=division.division_id,
                        division_name=division.name,
                        player_names=names,
                    )
                )
    return result


@router.get("/{session_id}/", response_model=SessionResponse)
def get_session_by_id(session_id: int, session: DBSession = Depends(get_session), _user: User = Depends(get_current_user)):
    s = session.get(Session, session_id)
    if not s or s.deleted:
        raise HTTPException(status_code=404, detail="Session not found")
    return _build_session_responses(session, [s])[0]


@router.get("/{session_id}/standings/", response_model=list[DivisionStandings])
def get_session_standings(
    session_id: int,
    session: DBSession = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    """Everyone who played in the session, division by division, as it stood at the end.

    Goes by the matches, so it includes divisions and players that were deleted since.
    """
    league_session = session.get(Session, session_id)
    if not league_session or league_session.deleted:
        raise HTTPException(status_code=404, detail="Session not found")

    matches = session.exec(
        select(Match).where(Match.session_id == session_id, Match.deleted == False)  # noqa: E712
    ).all()
    result = []
    for division in session.exec(
        select(Division)
        .where(Division.division_id.in_({m.division_id for m in matches}))
        .order_by(Division.name, Division.division_id)
    ):
        theirs = [m for m in matches if m.division_id == division.division_id]
        standings = get_standings(
            session,
            [m for m in theirs if m.completed],
            get_counted_byes(session, session_id, theirs),
        )
        if not standings:
            continue
        players = {
            p.player_id: p
            for p in session.exec(
                select(Player).where(Player.player_id.in_([s.player_id for s in standings]))
            )
        }
        result.append(
            DivisionStandings(
                division_id=division.division_id,
                division_name=division.name,
                standings=[
                    SessionStanding(
                        player_id=s.player_id,
                        first_name=players[s.player_id].first_name,
                        last_name=players[s.player_id].last_name,
                        score=s.score,
                        wins=s.wins,
                        losses=s.losses,
                        byes=s.byes,
                        bye_points=s.bye_points,
                    )
                    for s in standings
                ],
            )
        )
    return result


@router.get("/{session_id}/forfeits/", response_model=list[Forfeit])
def get_forfeits(
    session_id: int,
    session: DBSession = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    """The players who have forfeited the rest of the session."""
    return session.exec(
        select(Forfeit).where(
            Forfeit.session_id == session_id,
            Forfeit.reversed_at == None,  # noqa: E711
        )
    ).all()


@router.post("/", response_model=SessionResponse)
def create_session(body: SessionCreate, session: DBSession = Depends(get_session), _admin: User = Depends(require_admin)):
    db_session = Session(**body.model_dump(exclude={"division_ids"}))
    session.add(db_session)
    session.flush()
    _set_divisions(session, db_session.session_id, body.division_ids)
    session.commit()
    session.refresh(db_session)
    return _build_session_responses(session, [db_session])[0]


@router.put("/{session_id}/", response_model=SessionResponse)
def update_session(session_id: int, body: SessionUpdate, session: DBSession = Depends(get_session), _admin: User = Depends(require_admin)):
    db_session = session.get(Session, session_id)
    if not db_session or db_session.deleted:
        raise HTTPException(status_code=404, detail="Session not found")

    db_session.name = body.name
    db_session.match_time = body.match_time
    dues_added = body.dues > 0 and db_session.dues == 0
    db_session.dues = body.dues
    resumed = body.active and not db_session.active
    if body.active:
        db_session.ended_at = None
    elif db_session.active:
        db_session.ended_at = league_now()
    db_session.active = body.active
    if resumed:
        resume_session(session, session_id)
    if body.division_ids is not None:
        _set_divisions(session, session_id, body.division_ids)

    if dues_added:
        # Scheduling ties buy-ins to the session, but not while it had no dues. Whoever quit it back
        # then keeps theirs.
        matches = session.exec(
            select(Match).where(
                Match.session_id == session_id,
                Match.deleted == False,  # noqa: E712
            )
        ).all()
        playing = {p for m in matches for p in (m.player1_id, m.player2_id)} - {None}
        out = session.exec(
            select(Forfeit.player_id).where(
                Forfeit.session_id == session_id,
                Forfeit.reversed_at == None,  # noqa: E711
            )
        ).all()
        tie_to_session(session, session_id, playing - set(out))

    if body.dues == 0:
        # Matches that were only waiting for dues have nothing to wait for now. Oldest first,
        # because each one changes the ratings for the next.
        from routers.match import _complete_if_dues_settled

        waiting = session.exec(
            select(Match)
            .where(
                Match.session_id == session_id,
                Match.score_status == "confirmed",
                Match.completed == False,  # noqa: E712
                Match.deleted == False,  # noqa: E712
            )
            .order_by(Match.scheduled_date, Match.match_id)
            .with_for_update()
        ).all()
        for match in waiting:
            _complete_if_dues_settled(match, session)

    if body.update_existing_matches:
        # Without a specific time, they're at midnight, as when they're scheduled
        h, m = map(int, (body.match_time or "00:00").split(":"))
        matches = session.exec(
            select(Match).where(
                Match.session_id == session_id,
                Match.completed == False,  # noqa: E712
                Match.deleted == False,  # noqa: E712
            )
        ).all()
        for match in matches:
            match.scheduled_date = match.scheduled_date.replace(hour=h, minute=m, second=0, microsecond=0)
            session.add(match)

    session.add(db_session)
    session.commit()
    session.refresh(db_session)
    return _build_session_responses(session, [db_session])[0]


@router.delete("/{session_id}/")
def delete_session(session_id: int, session: DBSession = Depends(get_session), _admin: User = Depends(require_admin)):
    db_session = session.get(Session, session_id)
    if not db_session or db_session.deleted:
        raise HTTPException(status_code=404, detail="Session not found")
    db_session.deleted = True
    # Its played matches are still around, so it counts as ended
    if db_session.active:
        db_session.active = False
        db_session.ended_at = league_now()
    session.add(db_session)
    matches = session.exec(
        select(Match).where(Match.session_id == session_id, Match.deleted == False)  # noqa: E712
    ).all()
    delete_unplayed_matches(session, matches)
    session.commit()
    return {"ok": True}
