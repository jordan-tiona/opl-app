from datetime import datetime

from sqlmodel import Field, SQLModel


class Match(SQLModel, table=True):
    __tablename__ = "matches"
    match_id: int | None = Field(primary_key=True)
    session_id: int | None = Field(default=None, foreign_key="sessions.session_id")
    division_id: int = Field(foreign_key="divisions.division_id")
    player1_id: int = Field(foreign_key="players.player_id")
    player2_id: int | None = Field(default=None, foreign_key="players.player_id")
    is_bye: bool = Field(default=False)
    is_weekly: bool = Field(default=False)
    player1_rating: int
    player2_rating: int | None = Field(default=None)
    player1_weight: int = Field(default=0)
    player2_weight: int | None = Field(default=None)
    race: int = Field(default=3)
    scheduled_date: datetime
    completed: bool
    incompleted: bool = Field(default=False)
    reminder_sent: bool = Field(default=False)
    winner_id: int | None = Field(default=None, foreign_key="players.player_id")
    loser_id: int | None = Field(default=None, foreign_key="players.player_id")
    deleted: bool = Field(default=False)
    # "pending" | "confirmed" | "needs_review" | "disputed" | None
    score_status: str | None = Field(default=None)
    # When the players' scores first didn't match (UTC)
    mismatched_at: datetime | None = Field(default=None)
    # When a player was last emailed that a change to the other's score could mean strikes (UTC)
    mismatch_emailed_at: datetime | None = Field(default=None)
    # When it went to the admin, because the players didn't agree in time (UTC)
    disputed_at: datetime | None = Field(default=None)
    # How a dispute was settled: "adjusted" (the closer score was used), "voided" (they
    # disagreed on who won a game), or "admin"
    dispute_outcome: str | None = Field(default=None)
    # The player who forfeited the session or left the league, making this a bye for the other
    # player
    forfeited_by_player_id: int | None = Field(default=None, foreign_key="players.player_id")
    # The strike they got, when it's a bye only because they missed this one match. Removing the
    # strike brings the match back. Not a foreign key, because strikes already have one to matches.
    no_show_strike_id: int | None = Field(default=None)
