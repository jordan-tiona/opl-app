"""Points and standings for the matches of a session."""

from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from fractions import Fraction
from math import floor

from sqlmodel import Session, select

from models import Game, Match, MatchScoreSubmission, Player
from models import Session as LeagueSession
from services.scoring import week_has_started


@dataclass
class Standing:
    player_id: int
    score: int = 0
    wins: int = 0
    losses: int = 0
    # Byes so far, and the points they're worth, which are included in score
    byes: int = 0
    bye_points: int = 0
    # When the player got to their current score
    reached_at: datetime = datetime.min

    @property
    def record(self) -> Fraction:
        """The share of matches won."""
        return Fraction(self.wins, (self.wins + self.losses) or 1)


def get_counted_byes(session: Session, session_id: int, matches: Iterable[Match]) -> list[Match]:
    """The byes among a session's matches that count in its standings.

    A bye counts from the start of its week, unless the session ended before that.
    """
    league_session = session.get(LeagueSession, session_id)
    ended_at = league_session.ended_at if league_session else None
    return [m for m in matches if m.is_bye and week_has_started(m.scheduled_date, ended_at)]


def get_standings(
    session: Session, matches: list[Match], byes: Iterable[Match] = ()
) -> list[Standing]:
    """Rank everyone who played in these completed matches, best first.

    Each of *byes* is worth the player's average points per match, to the
    nearest point. It's worked out from the matches so far, so it moves with
    their average through the session.

    Ties on points are broken by match record, then by the matches the tied
    players had against each other, then by who got to that score first.
    """
    match_ids = [m.match_id for m in matches]
    games_by_match: dict[int, list[Game]] = defaultdict(list)
    for game in session.exec(select(Game).where(Game.match_id.in_(match_ids))):
        games_by_match[game.match_id].append(game)

    # Games are dated when the admin confirms the dues, so go by when the second
    # player entered their score. Matches scored by an admin only have the games.
    entered_at: dict[int, datetime] = {}
    for submission in session.exec(
        select(MatchScoreSubmission).where(MatchScoreSubmission.match_id.in_(match_ids))
    ):
        entered_at[submission.match_id] = max(
            submission.submitted_at, entered_at.get(submission.match_id, datetime.min)
        )

    standings: dict[int, Standing] = {}
    # (winner, loser) -> matches won
    head_to_head: Counter[tuple[int, int]] = Counter()
    for match in matches:
        games = games_by_match[match.match_id]
        if not games:
            continue  # a bye
        game_wins = Counter(g.winner_id for g in games)
        winner_id, winner_games = game_wins.most_common(1)[0]
        loser_id = match.player2_id if winner_id == match.player1_id else match.player1_id
        loser_games = game_wins[loser_id]

        # Whatever the race: 3 points for a shutout, otherwise 2, and 1 for the
        # loser if they were one game from winning.
        winner_points = 3 if loser_games == 0 else 2
        loser_points = 1 if 0 < loser_games == winner_games - 1 else 0

        winner = standings.setdefault(winner_id, Standing(winner_id))
        loser = standings.setdefault(loser_id, Standing(loser_id))
        winner.wins += 1
        loser.losses += 1
        head_to_head[winner_id, loser_id] += 1

        when = entered_at.get(match.match_id) or min(g.played_date for g in games)
        for standing, points in ((winner, winner_points), (loser, loser_points)):
            if points:
                standing.score += points
                standing.reached_at = max(standing.reached_at, when)

    for player_id, count in Counter(bye.player1_id for bye in byes).items():
        standing = standings.setdefault(player_id, Standing(player_id))
        played = standing.wins + standing.losses
        # Halves round up
        per_bye = floor(Fraction(standing.score, played) + Fraction(1, 2)) if played else 0
        standing.byes = count
        standing.bye_points = per_bye * count
        standing.score += standing.bye_points

    ratings = {
        p.player_id: p.rating
        for p in session.exec(select(Player).where(Player.player_id.in_(standings)))
    }

    def break_tie(tied: list[Standing]) -> list[Standing]:
        """Order players who have the same points and record."""
        if len(tied) == 1:
            return tied

        groups: dict[int, list[Standing]] = defaultdict(list)
        for player in tied:
            balance = sum(
                head_to_head[player.player_id, other.player_id]
                - head_to_head[other.player_id, player.player_id]
                for other in tied
            )
            groups[balance].append(player)
        if len(groups) == 1:
            # Rating only matters if they also got there at the same moment
            return sorted(tied, key=lambda s: (s.reached_at, -ratings[s.player_id], s.player_id))
        # Players still level may be separated by their own matches
        return [s for balance in sorted(groups, reverse=True) for s in break_tie(groups[balance])]

    level: dict[tuple[int, Fraction], list[Standing]] = defaultdict(list)
    for standing in standings.values():
        level[standing.score, standing.record].append(standing)
    return [s for key in sorted(level, reverse=True) for s in break_tie(level[key])]
