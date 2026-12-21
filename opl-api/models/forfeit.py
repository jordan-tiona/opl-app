from datetime import datetime

from sqlmodel import Field, SQLModel


class Forfeit(SQLModel, table=True):
    """A player out of a session for their third strike. Their remaining matches became byes."""

    __tablename__ = 'forfeits'
    forfeit_id: int | None = Field(default=None, primary_key=True)
    player_id: int = Field(foreign_key='players.player_id', index=True)
    session_id: int = Field(foreign_key='sessions.session_id', index=True)
    # The strike that made it three
    strike_id: int | None = Field(default=None, foreign_key='strikes.strike_id')
    created_at: datetime = Field(default_factory=datetime.utcnow)
    # Set when an admin removed a strike and the player was back in the session
    reversed_at: datetime | None = Field(default=None)
