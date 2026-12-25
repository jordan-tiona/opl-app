
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, func, select

from models import Player, PlayerRecord, User
from services.auth import get_current_user, require_admin
from services.conduct import leave_league, player_record
from services.database import get_session
from services.email_service import player_emails_enabled, send_welcome
from services.plain_text import looks_like_a_link
from services.scoring import refresh_upcoming_matches

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/players"
)


PAYMENT_NAMES = ("cashapp_name", "venmo_name", "zelle_name")
PAYMENT_NAME_LENGTH = 100


def hide_contact_info(player: Player, user: User) -> Player:
    """Blank a player's phone, email and payment names for everyone but themselves and admins."""
    if user.is_admin or user.player_id == player.player_id:
        return player
    hidden = dict.fromkeys(("phone", "email", *PAYMENT_NAMES), "")
    return Player(**{**player.model_dump(), **hidden})


def normalize_email(email: str | None) -> str:
    return (email or "").strip().lower()


def find_login(session: Session, email: str, player_id: int | None = None) -> User | None:
    """The login for this email. Fails if it belongs to another active player."""
    if not email:
        return None
    login = session.exec(select(User).where(func.lower(User.email) == email)).first()
    if login and login.player_id and login.player_id != player_id:
        owner = session.get(Player, login.player_id)
        if owner and not owner.deleted:
            raise HTTPException(
                status_code=400,
                detail=f"{owner.first_name} {owner.last_name} already uses that email",
            )
    return login


def link_login(session: Session, player: Player, login: User | None) -> None:
    """Make the player's email the one they sign in with. No email means no login."""
    current = session.exec(select(User).where(User.player_id == player.player_id)).first()
    if current and login is None and player.email:
        current.email = player.email
        session.add(current)
        return
    if current and current is not login:
        current.player_id = None
        session.add(current)
    if player.email:
        login = login or User(email=player.email)
        login.player_id = player.player_id
        session.add(login)


@router.get("/", response_model=list[Player])
def get_players(
    include_deleted: bool = False,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """The league's players. Removed ones can be included to name them in their matches."""
    query = select(Player)
    if not include_deleted:
        query = query.where(Player.deleted == False)  # noqa: E712
    players = session.exec(query).all()
    return [hide_contact_info(p, user) for p in players]


@router.get("/{player_id}/", response_model=Player)
def get_player(player_id: int, session: Session = Depends(get_session), user: User = Depends(get_current_user)):
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")
    return hide_contact_info(player, user)


def refuse_links_in_name(*names: str | None) -> None:
    """Names go into emails to other people, so they can't be used to send a link."""
    if any(name and looks_like_a_link(name) for name in names):
        raise HTTPException(
            status_code=400,
            detail="Names can't include web addresses. "
            "In a name like St. John, add a space after the period.",
        )


@router.post("/", response_model=Player)
def create_player(player: Player, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    refuse_links_in_name(player.first_name, player.last_name)
    player.email = normalize_email(player.email)
    login = find_login(session, player.email)
    session.add(player)
    session.flush()
    link_login(session, player, login)
    session.commit()
    session.refresh(player)
    return player


@router.post("/{player_id}/welcome/")
async def welcome_player(
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Email a player how to sign in and how the league works."""
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")
    if not player.email:
        raise HTTPException(status_code=400, detail="This player has no email address")
    if not player_emails_enabled():
        raise HTTPException(status_code=503, detail="Emails aren't set up here")
    try:
        await send_welcome(player.email, player.first_name)
    except Exception:
        logger.exception("Welcome email failed for player %s", player_id)
        raise HTTPException(status_code=502, detail="The mail server didn't accept it") from None
    return {"message": "The welcome email was sent."}


@router.get("/{player_id}/record/", response_model=PlayerRecord)
def get_player_record(
    player_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """The player's score mismatches, disputes and strikes."""
    if not session.get(Player, player_id):
        raise HTTPException(status_code=404, detail="Player not found")
    return player_record(session, player_id)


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
    # Non-admins can only update their name, phone, email settings and payment names
    allowed_fields = {"first_name", "last_name", "phone", "email_notifications", "match_reminders", *PAYMENT_NAMES} if not current_user.is_admin else None
    changes = {
        key: value
        for key, value in player.model_dump(exclude={"player_id", "deleted"}, exclude_unset=True).items()
        if not allowed_fields or key in allowed_fields
    }
    # Only what changed, so that a name saved before this can't block other edits
    refuse_links_in_name(
        *(
            changes[key]
            for key in ("first_name", "last_name")
            if key in changes and changes[key] != getattr(db_player, key)
        )
    )
    for key in PAYMENT_NAMES:
        if key in changes:
            changes[key] = (changes[key] or "").strip()
            if len(changes[key]) > PAYMENT_NAME_LENGTH:
                raise HTTPException(status_code=400, detail="That payment name is too long")
    if "email" in changes:
        changes["email"] = normalize_email(changes["email"])
        has_login = session.exec(select(User).where(User.player_id == player_id)).first()
        if not has_login or changes["email"] != normalize_email(db_player.email):
            login = find_login(session, changes["email"], player_id)
            db_player.email = changes["email"]
            link_login(session, db_player, login)
    for key, value in changes.items():
        setattr(db_player, key, value)
    session.add(db_player)
    if "rating" in changes:
        refresh_upcoming_matches(session, [player_id])

    session.commit()
    session.refresh(db_player)
    return db_player


@router.delete("/{player_id}/")
def delete_player(player_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    player = session.get(Player, player_id)
    if not player or player.deleted:
        raise HTTPException(status_code=404, detail="Player not found")
    leave_league(session, player)
    session.commit()
    return {"ok": True}
