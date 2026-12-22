
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from models import Division, DivisionPlayer, Match, Player, User
from routers.player import hide_contact_info
from services.auth import get_current_user, require_admin
from services.database import get_session
from services.scoring import get_started_matches, week_has_started


class DivisionUpdate(BaseModel):
    name: str
    day_of_week: int | None
    active: bool
    update_existing_matches: bool = False

router = APIRouter(
    prefix="/divisions"
)


@router.get("/", response_model=list[Division])
def get_divisions(active: bool | None = None, session: Session = Depends(get_session), _user: User = Depends(get_current_user)):
    query = select(Division).where(Division.deleted == False)  # noqa: E712
    if active is not None:
        query = query.where(Division.active == active)
    return session.exec(query).all()


@router.get("/{division_id}/", response_model=Division)
def get_division(division_id: int, session: Session = Depends(get_session), _user: User = Depends(get_current_user)):
    division = session.get(Division, division_id)
    if not division or division.deleted:
        raise HTTPException(status_code=404, detail="Division not found")
    return division


@router.post("/", response_model=Division)
def create_division(division: Division, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    session.add(division)
    session.commit()
    session.refresh(division)
    return division


@router.put("/{division_id}/", response_model=Division)
def update_division(division_id: int, body: DivisionUpdate, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    db_division = session.get(Division, division_id)
    if not db_division or db_division.deleted:
        raise HTTPException(status_code=404, detail="Division not found")

    db_division.name = body.name
    db_division.day_of_week = body.day_of_week
    db_division.active = body.active

    if body.update_existing_matches:
        matches = session.exec(
            select(Match).where(
                Match.division_id == division_id,
                Match.completed == False,  # noqa: E712
                Match.deleted == False,  # noqa: E712
            )
        ).all()
        for m in matches:
            monday = m.scheduled_date - timedelta(days=m.scheduled_date.weekday())
            if body.day_of_week is None:
                m.is_weekly = True
                m.scheduled_date = monday
            else:
                m.is_weekly = False
                m.scheduled_date = monday + timedelta(days=body.day_of_week)
            session.add(m)

    session.add(db_division)
    session.commit()
    session.refresh(db_division)
    return db_division


@router.get("/{division_id}/players/", response_model=list)
def get_division_players(division_id: int, session: Session = Depends(get_session), user: User = Depends(get_current_user)):
    division = session.get(Division, division_id)
    if not division or division.deleted:
        raise HTTPException(status_code=404, detail="Division not found")

    players = session.exec(
        select(Player)
        .join(DivisionPlayer, Player.player_id == DivisionPlayer.player_id)
        .where(DivisionPlayer.division_id == division_id)
        .where(Player.deleted == False)  # noqa: E712
    ).all()
    return [hide_contact_info(p, user) for p in players]


@router.post("/{division_id}/players/{player_id}/", response_model=DivisionPlayer)
def add_player_to_division(division_id: int, player_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    division = session.get(Division, division_id)
    if not division or division.deleted:
        raise HTTPException(status_code=404, detail="Division not found")

    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")

    existing = session.exec(
        select(DivisionPlayer).where(
            DivisionPlayer.division_id == division_id,
            DivisionPlayer.player_id == player_id,
        )
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Player already in this division")

    dp = DivisionPlayer(division_id=division_id, player_id=player_id)
    session.add(dp)
    session.commit()
    session.refresh(dp)
    return dp


@router.delete("/{division_id}/players/{player_id}/")
def remove_player_from_division(division_id: int, player_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    dp = session.exec(
        select(DivisionPlayer).where(
            DivisionPlayer.division_id == division_id,
            DivisionPlayer.player_id == player_id,
        )
    ).first()
    if not dp:
        raise HTTPException(status_code=404, detail="Player not in this division")

    session.delete(dp)
    session.commit()
    return {"ok": True}


@router.delete("/{division_id}/")
def delete_division(division_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    db_division = session.get(Division, division_id)
    if not db_division or db_division.deleted:
        raise HTTPException(status_code=404, detail="Division not found")
    db_division.deleted = True
    session.add(db_division)
    # Cascade: soft-delete the matches nobody played. Played ones stay in the players' history,
    # and so do ones with a score or a payment. Byes so far are part of the standings.
    matches = session.exec(
        select(Match).where(
            Match.division_id == division_id,
            Match.completed == False,  # noqa: E712
            Match.deleted == False,  # noqa: E712
        )
    ).all()
    started = get_started_matches(session, matches)
    for m in matches:
        past_bye = m.is_bye and week_has_started(m.scheduled_date)
        if m.match_id not in started and not past_bye:
            m.deleted = True
            session.add(m)
    session.commit()
    return {"ok": True}
