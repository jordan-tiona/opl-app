import random
from collections.abc import Sequence
from datetime import datetime, timedelta
from math import floor

from models import Match, Player
from services.matchups import choose_matchups


def get_match_weight(rating1: int, rating2: int) -> tuple[int, int]:
    """Calculate match weights (race lengths) based on rating difference.

    The higher-rated player gets the higher weight (more balls to pocket).
    Returns (player1_weight, player2_weight).
    """
    diff = abs(rating1 - rating2)

    if diff <= 50:
        high, low = 8, 8
    elif diff <= 100:
        high, low = 8, 7
    elif diff <= 150:
        high, low = 9, 7
    elif diff <= 200:
        high, low = 9, 6
    elif diff <= 250:
        high, low = 10, 6
    elif diff <= 300:
        high, low = 10, 5
    elif diff <= 350:
        high, low = 11, 5
    elif diff <= 400:
        high, low = 11, 4
    else:
        high, low = 12, 4

    if rating1 >= rating2:
        return (high, low)
    return (low, high)


def schedule_round_robin(players: list[Player], start_date: datetime, session_id: int, division_id: int, *, weeks: int | None = None, double: bool = True, is_weekly: bool = False, race: int = 3, rng: random.Random | None = None, earlier: Sequence[Match] = ()) -> list[Match]:
    """Generate a round robin schedule using the circle method, one round a week.

    Each round of the circle pairs everyone off, and one full cycle of rounds
    has everyone play everyone once. With *weeks*, the session lasts that many
    rounds: a shorter session plays part of a cycle, so no one meets an opponent
    twice; a longer one goes round again, and the rounds of its last, partial
    cycle are picked at random, so the rematches fall on random opponents. With
    an odd number of players each round has one bye, so match counts can differ
    by one.

    Without *weeks*, *double* plays two full cycles (home-and-away), or one
    when False.

    *earlier* is the session's matches and byes so far, for a schedule made
    partway through. Players then get the opponents they've met the least.

    The same players in the same order get the same schedule from an *rng* with
    the same seed.
    """
    rng = rng or random.Random()
    n = len(players)
    if n < 2:
        return []

    # Shuffle players before scheduling to randomize matchups
    shuffled = list(players)
    rng.shuffle(shuffled)

    # Circle method requires an even number; pad with None (bye) if odd
    padded = shuffled + ([None] if n % 2 != 0 else [])
    num_players = len(padded)
    num_rounds = num_players - 1  # rounds per leg

    def get_round_pairings(round_num: int) -> list[tuple]:
        # Fixed player (last) vs the rotating slot
        pairings = [(padded[num_rounds], padded[round_num])]
        # Remaining pairs mirror around the fixed slot
        for i in range(1, num_players // 2):
            pairings.append((
                padded[(round_num + i) % num_rounds],
                padded[(round_num - i) % num_rounds],
            ))
        return pairings

    if weeks is None:
        weeks = num_rounds * (2 if double else 1)
    full_legs, extra_rounds = divmod(weeks, num_rounds)
    # (leg, round) for each week: whole cycles in order, then a random part of one
    rounds = [(leg, r) for leg in range(full_legs) for r in range(num_rounds)]
    # The weeks past the last whole cycle replay random rounds of it
    extra = range(extra_rounds) if full_legs == 0 else rng.sample(range(num_rounds), extra_rounds)
    rounds += [(full_legs, r) for r in extra]

    # Swap home/away between legs
    pairings = [
        [(p1, p2) if leg % 2 == 0 else (p2, p1) for p1, p2 in get_round_pairings(round_num)]
        for leg, round_num in rounds
    ]
    if earlier:
        pairings = _follow_on(pairings, players, earlier, rng)

    matches = []
    for week, round_pairings in enumerate(pairings):
        round_date = start_date + timedelta(weeks=week)
        if is_weekly:
            # Snap to Monday of the week
            round_date = round_date - timedelta(days=round_date.weekday())
        for home, away in round_pairings:
            if home is None or away is None:
                bye_player = away if home is None else home
                matches.append(Match(
                    session_id=session_id,
                    division_id=division_id,
                    player1_id=bye_player.player_id,
                    player1_rating=bye_player.rating,
                    scheduled_date=round_date,
                    completed=False,
                    is_bye=True,
                    is_weekly=is_weekly,
                    race=race,
                ))
                continue
            w1, w2 = get_match_weight(home.rating, away.rating)
            matches.append(Match(
                session_id=session_id,
                division_id=division_id,
                player1_id=home.player_id,
                player2_id=away.player_id,
                player1_rating=home.rating,
                player2_rating=away.rating,
                player1_weight=w1,
                player2_weight=w2,
                scheduled_date=round_date,
                completed=False,
                is_weekly=is_weekly,
                race=race,
            ))

    return matches


def _follow_on(pairings: list, players: list[Player], earlier: Sequence[Match], rng: random.Random) -> list:
    """Change the pairings to fit the matches so far."""
    by_id = {None: None, **{p.player_id: p for p in players}}
    # One that wasn't played doesn't count as having met. A bye's opponent is None.
    met = [m for m in earlier if m.is_bye or not m.incompleted]
    last_date = max((m.scheduled_date for m in met), default=None)
    last_week = [m for m in met if last_date - m.scheduled_date < timedelta(days=7)]
    chosen = choose_matchups(
        [[tuple(p and p.player_id for p in pair) for pair in week] for week in pairings],
        [(m.player1_id, m.player2_id) for m in met],
        [(m.player1_id, m.player2_id) for m in last_week],
        rng,
    )
    return [[(by_id[a], by_id[b]) for a, b in week] for week in chosen]


def get_player_weight(match: Match, player_id: int) -> int:
    """The balls this player needs to win a game of the match."""
    return match.player1_weight if player_id == match.player1_id else match.player2_weight


def calculate_rating_change(
    winner_robustness: int, loser_robustness: int, balls_remaining: int, loser_weight: int
) -> tuple[int, int]:
    """How one game changes the winner's and the loser's ratings.

    Each side moves more in their first games. The bonus is how far from out the loser was, as a
    share of their weight: a loser who didn't pocket a ball is worth 8 at any weight.
    """
    bonus = round(balls_remaining * 8 / loser_weight)
    winner_change = floor(23 * (0.943 ** winner_robustness)) + bonus
    loser_change = -(floor(23 * (0.943 ** loser_robustness)) + bonus)
    return (winner_change, loser_change)
