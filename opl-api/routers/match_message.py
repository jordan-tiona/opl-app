"""Chat between the two players in a match, for arranging when and where to play."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlmodel import Session, or_, select

from models import Match, MatchMessage, Player, User
from services.auth import get_current_user
from services.database import get_session
from services.scoring import is_match_week

router = APIRouter(prefix='/match-messages')


class MessageIn(BaseModel):
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class MessageOut(BaseModel):
    message_id: int
    sender_id: int
    body: str
    created_at: datetime


class ChatPlayer(BaseModel):
    player_id: int
    name: str


class Chat(BaseModel):
    match_id: int
    scheduled_date: datetime
    players: list[ChatPlayer]
    is_open: bool
    messages: list[MessageOut]


class ChatSummary(BaseModel):
    match_id: int
    scheduled_date: datetime
    opponent_name: str
    last_message: str
    last_message_at: datetime
    unread_count: int


def _get_match(session: Session, match_id: int, user: User) -> Match:
    """Get a match whose chat the user may read: their own, or any for an admin."""
    match = session.get(Match, match_id)
    if not match or match.deleted or match.is_bye:
        raise HTTPException(status_code=404, detail='Match not found')
    if not user.is_admin and not _is_playing(match, user):
        raise HTTPException(status_code=403, detail='You are not a player in this match')
    return match


def _is_playing(match: Match, user: User) -> bool:
    return user.player_id is not None and user.player_id in (match.player1_id, match.player2_id)


def _is_open(match: Match) -> bool:
    """Chats open a week early, so a match on a Monday can still be arranged. They stay open while
    the scores don't match, so the players can sort it out."""
    return match.score_status == 'needs_review' or is_match_week(
        match.scheduled_date, weeks_early=1
    )


def _name(session: Session, player_id: int) -> str:
    player = session.get(Player, player_id)
    return f'{player.first_name} {player.last_name}'


def _message_out(message: MatchMessage) -> MessageOut:
    return MessageOut(
        message_id=message.message_id,
        sender_id=message.sender_id,
        body=message.body,
        created_at=message.created_at.replace(tzinfo=UTC),
    )


@router.get('/', response_model=list[ChatSummary])
def list_chats(session: Session = Depends(get_session), user: User = Depends(get_current_user)):
    """List the user's own chats that have messages, newest first.

    A match that became a bye, because the opponent forfeited, has no chat unless it's restored.
    """
    if not user.player_id:
        return []

    rows = session.exec(
        select(MatchMessage, Match)
        .join(Match, Match.match_id == MatchMessage.match_id)
        .where(
            or_(Match.player1_id == user.player_id, Match.player2_id == user.player_id),
            Match.deleted == False,  # noqa: E712
            Match.is_bye == False,  # noqa: E712
        )
        .order_by(MatchMessage.message_id.desc())
    ).all()

    chats: dict[int, ChatSummary] = {}
    for message, match in rows:
        if match.match_id not in chats:
            opponent_id = (
                match.player2_id if match.player1_id == user.player_id else match.player1_id
            )
            chats[match.match_id] = ChatSummary(
                match_id=match.match_id,
                scheduled_date=match.scheduled_date,
                opponent_name=_name(session, opponent_id),
                last_message=message.body,
                last_message_at=message.created_at.replace(tzinfo=UTC),
                unread_count=0,
            )
        if message.sender_id != user.player_id and message.read_at is None:
            chats[match.match_id].unread_count += 1
    return list(chats.values())


@router.get('/{match_id}/', response_model=Chat)
def get_chat(
    match_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    match = _get_match(session, match_id, user)
    messages = session.exec(
        select(MatchMessage)
        .where(MatchMessage.match_id == match_id)
        .order_by(MatchMessage.message_id)
    ).all()
    return Chat(
        match_id=match_id,
        scheduled_date=match.scheduled_date,
        players=[
            ChatPlayer(player_id=player_id, name=_name(session, player_id))
            for player_id in (match.player1_id, match.player2_id)
        ],
        is_open=_is_open(match),
        messages=[_message_out(m) for m in messages],
    )


@router.post('/{match_id}/', response_model=MessageOut)
def send_message(
    match_id: int,
    data: MessageIn,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    match = _get_match(session, match_id, user)
    if not _is_playing(match, user):
        raise HTTPException(status_code=403, detail='Only the two players can send messages')
    if not _is_open(match):
        raise HTTPException(
            status_code=400,
            detail='This chat is only open the week of the match and the week before',
        )

    message = MatchMessage(match_id=match_id, sender_id=user.player_id, body=data.body)
    session.add(message)
    session.commit()
    session.refresh(message)
    return _message_out(message)


@router.put('/{match_id}/read/')
def mark_read(
    match_id: int,
    up_to: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Mark the opponent's messages as read, up to the last one the user has seen."""
    match = _get_match(session, match_id, user)
    # An admin looking in must not clear a player's unread messages.
    if _is_playing(match, user):
        unread = session.exec(
            select(MatchMessage).where(
                MatchMessage.match_id == match_id,
                MatchMessage.sender_id != user.player_id,
                MatchMessage.message_id <= up_to,
                MatchMessage.read_at == None,  # noqa: E711
            )
        ).all()
        for message in unread:
            message.read_at = datetime.utcnow()
            session.add(message)
        session.commit()
    return {'ok': True}
