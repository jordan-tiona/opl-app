from datetime import datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, SQLModel


class BuyIn(SQLModel, table=True):
    """What a player pays to join a session. It covers their dues for their last two matches."""

    __tablename__ = 'buy_ins'
    __table_args__ = (UniqueConstraint('session_id', 'player_id'),)
    buy_in_id: int | None = Field(default=None, primary_key=True)
    session_id: int = Field(foreign_key='sessions.session_id')
    player_id: int = Field(foreign_key='players.player_id', index=True)
    amount: int
    # "cashapp" | "venmo" | "zelle". None if an admin marked it as paid without a report.
    payment_method: str | None = Field(default=None)
    player_confirmed_at: datetime | None = Field(default=None)
    admin_confirmed_at: datetime | None = Field(default=None)
    # "player_pending" | "confirmed"
    status: str = Field(default='player_pending')
