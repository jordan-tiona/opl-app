import random
from collections import Counter
from datetime import datetime, timedelta
from itertools import combinations, pairwise

import pytest

from models import Player
from utils import schedule_round_robin

START = datetime(2027, 2, 15)


def players(count):
    return [
        Player(player_id=i, first_name=f'P{i}', last_name='T', rating=600, phone='', email='')
        for i in range(1, count + 1)
    ]


def pair(match):
    return frozenset((match.player1_id, match.player2_id))


def reschedule(count, left, before, weeks, seed):
    """Play some weeks, then make a new schedule for the players who are left."""

    def new(n, start, length, **kwargs):
        rng = random.Random(seed)
        return schedule_round_robin(players(n), start, 1, 1, weeks=length, rng=rng, **kwargs)

    old = new(count, START, before)
    return old, new(left, START + timedelta(weeks=before), weeks, earlier=old)


@pytest.mark.parametrize('seed', range(5))
@pytest.mark.parametrize(
    'count, left, before, weeks',
    [(10, 8, 4, 12), (10, 9, 5, 11), (11, 9, 4, 12), (20, 18, 6, 10), (10, 10, 4, 12)],
)
def test_opponents_and_byes_stay_even_after_players_leave(count, left, before, weeks, seed):
    old, new = reschedule(count, left, before, weeks, seed)
    everyone = range(1, left + 1)

    for week in {m.scheduled_date for m in new}:
        slots = [
            p
            for m in new
            if m.scheduled_date == week
            for p in (m.player1_id, m.player2_id)
            if p is not None
        ]
        assert sorted(slots) == list(everyone)

    met = Counter(pair(m) for m in [*old, *new] if not m.is_bye)
    times = [met[frozenset(p)] for p in combinations(everyone, 2)]
    assert max(times) - min(times) <= 1

    byes = Counter(m.player1_id for m in [*old, *new] if m.is_bye)
    if left % 2:
        assert max(byes[p] for p in everyone) - min(byes[p] for p in everyone) <= 1
    else:
        assert not any(m.is_bye for m in new)


def test_nobody_plays_the_same_opponent_two_weeks_running():
    for seed in range(5):
        old, new = reschedule(10, 10, 5, 11, seed)
        weeks = {}
        for m in [*old, *new]:
            weeks.setdefault(m.scheduled_date, set()).add(pair(m))
        assert all(not weeks[a] & weeks[b] for a, b in pairwise(sorted(weeks)))


def test_two_players_can_only_play_each_other():
    _, new = reschedule(3, 2, 2, 4, 0)
    assert [pair(m) for m in new] == [frozenset((1, 2))] * 4


def test_the_same_seed_gives_the_same_schedule():
    first, second = (reschedule(10, 8, 4, 12, 7)[1] for _ in range(2))
    assert [(m.player1_id, m.player2_id) for m in first] == [
        (m.player1_id, m.player2_id) for m in second
    ]
