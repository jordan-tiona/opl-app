from datetime import datetime

from sqlmodel import Field, SQLModel


class MatchMessage(SQLModel, table=True):
    """A chat message from one player in a match to the other."""

    __tablename__ = 'match_messages'
    message_id: int | None = Field(default=None, primary_key=True)
    match_id: int = Field(foreign_key='matches.match_id', index=True)
    sender_id: int = Field(foreign_key='players.player_id')
    body: str
    # All times are UTC.
    created_at: datetime = Field(default_factory=datetime.utcnow)
    read_at: datetime | None = Field(default=None)
    # When the opponent was emailed, or would have been if they hadn't opted out.
    notified_at: datetime | None = Field(default=None)
