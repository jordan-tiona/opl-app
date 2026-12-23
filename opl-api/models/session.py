from datetime import datetime

from pydantic import BaseModel
from sqlmodel import Field, SQLModel


class Session(SQLModel, table=True):
    __tablename__ = "sessions"
    session_id: int | None = Field(primary_key=True, index=True)
    name: str
    match_time: str | None = Field(default=None)  # HH:MM; None=flexible (no specific time)
    dues: int = Field(default=10)  # dues in dollars; 0 = no dues
    active: bool = Field(default=True)
    # When an admin made it inactive, in league time like the match dates. Byes from later weeks
    # don't count. None for sessions that ended before this was recorded.
    ended_at: datetime | None = Field(default=None)
    deleted: bool = Field(default=False)


class SessionDivision(SQLModel, table=True):
    """A division that plays in a session."""

    __tablename__ = "session_divisions"
    session_id: int = Field(foreign_key="sessions.session_id", primary_key=True)
    division_id: int = Field(foreign_key="divisions.division_id", primary_key=True)


class SessionResponse(BaseModel):
    session_id: int
    name: str
    match_time: str | None
    dues: int
    active: bool
    deleted: bool
    division_ids: list[int]
    start_date: str | None = None
    end_date: str | None = None
