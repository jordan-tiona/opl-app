"""Rules shared by the ways a match can be scored."""

from collections.abc import Iterable
from zoneinfo import ZoneInfo

from sqlalchemy import or_
from sqlmodel import Session, select

from models import Match, Player
from utils import get_match_weight

# Match dates are stored without a time zone and mean local time here.
LEAGUE_TZ = ZoneInfo('America/Denver')


def refresh_upcoming_matches(session: Session, player_ids: Iterable[int]) -> None:
    """Bring ratings and weights on the players' unplayed matches up to date."""
    ids = list(player_ids)
    matches = session.exec(
        select(Match).where(
            Match.completed == False,  # noqa: E712
            Match.deleted == False,  # noqa: E712
            or_(Match.player1_id.in_(ids), Match.player2_id.in_(ids)),
        )
    ).all()
    for match in matches:
        player1 = session.get(Player, match.player1_id)
        match.player1_rating = player1.rating
        if match.player2_id is not None:
            player2 = session.get(Player, match.player2_id)
            match.player2_rating = player2.rating
            match.player1_weight, match.player2_weight = get_match_weight(
                player1.rating, player2.rating
            )
        session.add(match)
