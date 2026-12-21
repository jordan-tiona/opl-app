from datetime import datetime, timedelta

from sqlmodel import Field, SQLModel

# A strike counts against a player for six months
STRIKE_LIFETIME = timedelta(days=183)


class Strike(SQLModel, table=True):
    """A mark against a player, such as for a score dispute that looked like cheating."""

    __tablename__ = 'strikes'
    strike_id: int | None = Field(default=None, primary_key=True)
    player_id: int = Field(foreign_key='players.player_id', index=True)
    match_id: int | None = Field(default=None, foreign_key='matches.match_id')
    reason: str
    given_at: datetime = Field(default_factory=datetime.utcnow)
    # None when the league gave it automatically
    given_by_user_id: int | None = Field(default=None, foreign_key='users.user_id')
    # Set when an admin takes it back
    removed_at: datetime | None = Field(default=None)

    def is_active(self, now: datetime) -> bool:
        return self.removed_at is None and now < self.given_at + STRIKE_LIFETIME


class StrikeResponse(SQLModel):
    strike_id: int
    player_id: int
    match_id: int | None
    reason: str
    given_at: datetime
    given_by_user_id: int | None
    removed_at: datetime | None
    expires_at: datetime
    active: bool


class PlayerRecord(SQLModel):
    """How often a player's scores have been in question, for an admin deciding a dispute."""

    player_id: int
    # Scores that didn't match at first, which the players then sorted out themselves
    mismatches: int
    # Scores the players couldn't agree on, which went to the admin
    disputes: int
    # Newest first, including expired and removed ones
    strikes: list[StrikeResponse]
