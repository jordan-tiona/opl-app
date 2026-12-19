
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from services.auth import get_current_user, require_admin
from services.database import get_session
from models import Player, User

router = APIRouter(
    prefix="/players"
)


def hide_contact_info(player: Player, user: User) -> Player:
    """Blank a player's phone and email for everyone but themselves and admins."""
    if user.is_admin or user.player_id == player.player_id:
        return player
    return Player(**{**player.model_dump(), "phone": "", "email": ""})


@router.get("/", response_model=list[Player])
def get_players(session: Session = Depends(get_session), user: User = Depends(get_current_user)):
    players = session.exec(select(Player).where(Player.deleted == False)).all()  # noqa: E712
    return [hide_contact_info(p, user) for p in players]


@router.get("/{player_id}/", response_model=Player)
def get_player(player_id: int, session: Session = Depends(get_session), user: User = Depends(get_current_user)):
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")
    return hide_contact_info(player, user)


@router.post("/", response_model=Player)
def create_player(player: Player, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    session.add(player)
    session.commit()
    session.refresh(player)

    # Create a User for this player's email
    existing_user = session.exec(select(User).where(User.email == player.email)).first()
    if not existing_user:
        session.add(User(email=player.email, player_id=player.player_id))
        session.commit()

    return player


@router.get("/{player_id}/divisions/")
def get_player_divisions(player_id: int, active: bool | None = None, session: Session = Depends(get_session), _user: User = Depends(get_current_user)):
    from models import Division, DivisionPlayer

    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")

    query = (
        select(Division)
        .join(DivisionPlayer, Division.division_id == DivisionPlayer.division_id)
        .where(DivisionPlayer.player_id == player_id)
        .where(Division.deleted == False)  # noqa: E712
    )
    if active is not None:
        query = query.where(Division.active == active)
    return session.exec(query).all()


@router.put("/{player_id}/", response_model=Player)
def update_player(player_id: int, player: Player, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    # Allow admin or the player themselves
    if not current_user.is_admin and current_user.player_id != player_id:
        raise HTTPException(status_code=403, detail="Not authorized to update this player")
    db_player = session.get(Player, player_id)
    if not db_player or db_player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")
    # Non-admins can only update their name, phone and email settings
    allowed_fields = {"first_name", "last_name", "phone", "email_notifications", "match_reminders"} if not current_user.is_admin else None
    old_email = db_player.email
    for key, value in player.model_dump(exclude={"player_id", "deleted"}, exclude_unset=True).items():
        if allowed_fields and key not in allowed_fields:
            continue
        setattr(db_player, key, value)
    session.add(db_player)

    if db_player.email != old_email:
        user = session.exec(select(User).where(User.player_id == player_id)).first()
        if user:
            user.email = db_player.email
            session.add(user)

    session.commit()
    session.refresh(db_player)
    return db_player


@router.delete("/{player_id}/")
def delete_player(player_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")
    player.deleted = True
    session.add(player)
    session.commit()
    return {"ok": True}
