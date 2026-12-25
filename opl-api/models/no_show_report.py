from datetime import datetime

from sqlmodel import Field, SQLModel, UniqueConstraint


class NoShowReport(SQLModel, table=True):
    """A player telling the admin that their opponent didn't answer or show up."""

    __tablename__ = 'no_show_reports'
    __table_args__ = (UniqueConstraint('match_id', 'reporter_id'),)

    report_id: int | None = Field(default=None, primary_key=True)
    match_id: int = Field(foreign_key='matches.match_id', index=True)
    reporter_id: int = Field(foreign_key='players.player_id')
    note: str = Field(default='')
    created_at: datetime = Field(default_factory=datetime.utcnow)
    # Set once the admin has decided
    resolved_at: datetime | None = Field(default=None)
