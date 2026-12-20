from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from models import (
    DivisionPlayer,
    Message,
    MessageRecipient,
    Player,
    User,
)
from services.auth import get_current_user, require_admin
from services.database import get_session

router = APIRouter(prefix="/messages")


class MessageCreate(BaseModel):
    subject: str
    body: str
    recipient_type: str  # "player" | "division" | "league"
    recipient_id: int | None = None
    player_ids: list[int] | None = None  # for multi-player targeting
    send_email: bool = False


class MessageOut(BaseModel):
    message_id: int
    subject: str
    body: str
    sender_id: int
    recipient_type: str
    recipient_id: int | None
    created_at: datetime
    is_read: bool


@router.post("/")
def create_message(
    data: MessageCreate,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    admin: User = Depends(require_admin),
):
    if data.recipient_type == "player":
        if not data.player_ids:
            raise HTTPException(status_code=400, detail="player_ids required for player messages")
        msg = Message(
            subject=data.subject,
            body=data.body,
            sender_id=admin.user_id,
            recipient_type="player",
            recipient_id=None,
        )
        session.add(msg)
        session.commit()
        session.refresh(msg)
        for pid in data.player_ids:
            session.add(MessageRecipient(message_id=msg.message_id, player_id=pid))
        session.commit()

        if data.send_email:
            _schedule_emails(background_tasks, session, data, Player.player_id.in_(data.player_ids))

        return msg
    else:
        msg = Message(
            subject=data.subject,
            body=data.body,
            sender_id=admin.user_id,
            recipient_type=data.recipient_type,
            recipient_id=data.recipient_id,
        )
        session.add(msg)
        session.commit()
        session.refresh(msg)

        if data.send_email and data.recipient_type == "league":
            _schedule_emails(background_tasks, session, data)
        elif data.send_email and data.recipient_type == "division" and data.recipient_id:
            in_division = select(DivisionPlayer.player_id).where(
                DivisionPlayer.division_id == data.recipient_id
            )
            _schedule_emails(background_tasks, session, data, Player.player_id.in_(in_division))

        return msg


def _schedule_emails(
    background_tasks: BackgroundTasks, session: Session, data: MessageCreate, *who
) -> None:
    """Email the message to the matching players who are in the league and have emails on."""
    from services.email_service import send_announcement

    players = session.exec(
        select(Player).where(
            Player.deleted == False,  # noqa: E712
            Player.email_notifications == True,  # noqa: E712
            *who,
        )
    ).all()
    recipients = [(p.email, p.player_id) for p in players if p.email]
    if recipients:
        background_tasks.add_task(send_announcement, recipients, data.subject, data.body)


@router.get("/", response_model=list[MessageOut])
def list_messages(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    if not user.player_id:
        if user.is_admin:
            # Admin sees all messages
            messages = session.exec(
                select(Message).order_by(Message.created_at.desc())
            ).all()
            return [
                MessageOut(
                    message_id=m.message_id,
                    subject=m.subject,
                    body=m.body,
                    sender_id=m.sender_id,
                    recipient_type=m.recipient_type,
                    recipient_id=m.recipient_id,
                    created_at=m.created_at,
                    is_read=True,
                )
                for m in messages
            ]
        raise HTTPException(status_code=400, detail="No player linked to this user")

    player_id = user.player_id

    # Get division IDs for this player
    div_ids = [
        dp.division_id
        for dp in session.exec(
            select(DivisionPlayer).where(DivisionPlayer.player_id == player_id)
        ).all()
    ]

    # Get all messages for this player
    # 1. Direct player messages via MessageRecipient
    direct_msg_ids = [
        mr.message_id
        for mr in session.exec(
            select(MessageRecipient).where(MessageRecipient.player_id == player_id)
        ).all()
    ]

    # 2. Division messages
    # 3. League messages
    all_messages = []

    if direct_msg_ids:
        direct = session.exec(
            select(Message).where(Message.message_id.in_(direct_msg_ids))
        ).all()
        all_messages.extend(direct)

    if div_ids:
        div_messages = session.exec(
            select(Message).where(
                Message.recipient_type == "division",
                Message.recipient_id.in_(div_ids),
            )
        ).all()
        all_messages.extend(div_messages)

    league_messages = session.exec(
        select(Message).where(Message.recipient_type == "league")
    ).all()
    all_messages.extend(league_messages)

    # Deduplicate by message_id
    seen = set()
    unique_messages = []
    for m in all_messages:
        if m.message_id not in seen:
            seen.add(m.message_id)
            unique_messages.append(m)

    # Sort by created_at desc
    unique_messages.sort(key=lambda m: m.created_at, reverse=True)

    # Get read status
    read_map = {}
    if unique_messages:
        msg_ids = [m.message_id for m in unique_messages]
        recipients = session.exec(
            select(MessageRecipient).where(
                MessageRecipient.message_id.in_(msg_ids),
                MessageRecipient.player_id == player_id,
            )
        ).all()
        read_map = {r.message_id: r.read_at is not None for r in recipients}

    return [
        MessageOut(
            message_id=m.message_id,
            subject=m.subject,
            body=m.body,
            sender_id=m.sender_id,
            recipient_type=m.recipient_type,
            recipient_id=m.recipient_id,
            created_at=m.created_at,
            is_read=read_map.get(m.message_id, False),
        )
        for m in unique_messages
    ]


def _get_readable(session: Session, message_id: int, user: User) -> Message:
    """Get a message the user may read: one sent to them, or any for an admin."""
    msg = session.get(Message, message_id)
    if not msg or not (user.is_admin or _is_recipient(session, msg, user.player_id)):
        raise HTTPException(status_code=404, detail="Message not found")
    return msg


def _is_recipient(session: Session, msg: Message, player_id: int | None) -> bool:
    if not player_id:
        return False
    if msg.recipient_type == "league":
        return True
    if msg.recipient_type == "division":
        query = select(DivisionPlayer).where(
            DivisionPlayer.division_id == msg.recipient_id,
            DivisionPlayer.player_id == player_id,
        )
    else:
        query = select(MessageRecipient).where(
            MessageRecipient.message_id == msg.message_id,
            MessageRecipient.player_id == player_id,
        )
    return session.exec(query).first() is not None


@router.get("/{message_id}/")
def get_message(
    message_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    return _get_readable(session, message_id, user)


@router.put("/{message_id}/read/")
def mark_read(
    message_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    if not user.player_id:
        raise HTTPException(status_code=400, detail="No player linked to this user")

    _get_readable(session, message_id, user)

    recipient = session.exec(
        select(MessageRecipient).where(
            MessageRecipient.message_id == message_id,
            MessageRecipient.player_id == user.player_id,
        )
    ).first()

    if recipient:
        if not recipient.read_at:
            recipient.read_at = datetime.utcnow()
            session.add(recipient)
            session.commit()
    else:
        # Create read tracking row for division/league messages
        session.add(
            MessageRecipient(
                message_id=message_id,
                player_id=user.player_id,
                read_at=datetime.utcnow(),
            )
        )
        session.commit()

    return {"ok": True}


@router.delete("/{message_id}/")
def delete_message(
    message_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    msg = session.get(Message, message_id)
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")

    # Delete associated recipients
    recipients = session.exec(
        select(MessageRecipient).where(MessageRecipient.message_id == message_id)
    ).all()
    for r in recipients:
        session.delete(r)

    session.delete(msg)
    session.commit()
    return {"ok": True}
