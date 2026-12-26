from datetime import datetime

from sqlalchemy import Index, UniqueConstraint, text
from sqlmodel import Field, SQLModel


class BuyIn(SQLModel, table=True):
    """What a player pays to join. It covers their dues for the last two matches of their first
    session. Without a session yet, it's for whichever one they're scheduled in first."""

    __tablename__ = 'buy_ins'
    __table_args__ = (
        UniqueConstraint('session_id', 'player_id'),
        # The one above allows any number without a session
        Index(
            'uq_buy_ins_player_without_session',
            'player_id',
            unique=True,
            sqlite_where=text('session_id IS NULL'),
            postgresql_where=text('session_id IS NULL'),
        ),
    )
    buy_in_id: int | None = Field(default=None, primary_key=True)
    session_id: int | None = Field(default=None, foreign_key='sessions.session_id')
    player_id: int = Field(foreign_key='players.player_id', index=True)
    amount: int
    # "cashapp" | "venmo" | "zelle". None if an admin marked it as paid without a report.
    payment_method: str | None = Field(default=None)
    player_confirmed_at: datetime | None = Field(default=None)
    admin_confirmed_at: datetime | None = Field(default=None)
    # "player_pending" | "confirmed" | "waived". A waived one has an amount of 0.
    status: str = Field(default='player_pending')
