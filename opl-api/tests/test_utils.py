from collections import Counter
from datetime import datetime, timedelta
from itertools import pairwise

import pytest

from models import Player
from utils import calculate_rating_change, get_match_weight, schedule_round_robin

START = datetime(2025, 1, 1)  # a Wednesday


class TestMatchWeight:
    # The table published in about.md, checked at both ends of every band.
    @pytest.mark.parametrize(
        ('low_diff', 'high_diff', 'weights'),
        [
            (0, 50, (8, 8)),
            (51, 100, (8, 7)),
            (101, 150, (9, 7)),
            (151, 200, (9, 6)),
            (201, 250, (10, 6)),
            (251, 300, (10, 5)),
            (301, 350, (11, 5)),
            (351, 400, (11, 4)),
            (401, 450, (12, 4)),
        ],
    )
    def test_matches_published_table(self, low_diff, high_diff, weights):
        assert get_match_weight(600 + low_diff, 600) == weights
        assert get_match_weight(600 + high_diff, 600) == weights

    def test_higher_weight_goes_to_the_higher_rated_player(self):
        assert get_match_weight(800, 600) == (9, 6)
        assert get_match_weight(600, 800) == (6, 9)


class TestRatingChange:
    @pytest.mark.parametrize(
        ('winner_games', 'loser_games', 'balls', 'expected'),
        [
            (0, 0, 0, (23, -23)),
            (0, 0, 8, (31, -31)),
            (10, 10, 3, (15, -15)),  # floor(23 * 0.943^10) = 12
            (0, 10, 3, (26, -15)),  # each side uses its own experience
            (200, 200, 4, (4, -4)),  # only the balls count for veterans
        ],
    )
    def test_values(self, winner_games, loser_games, balls, expected):
        assert calculate_rating_change(winner_games, loser_games, balls) == expected


class TestScheduleRoundRobin:
    def schedule(self, count, **kwargs):
        players = [
            Player(player_id=i, first_name=f'P{i}', last_name='T', rating=600, phone='', email='')
            for i in range(1, count + 1)
        ]
        return schedule_round_robin(players, START, 7, 42, **kwargs)

    @pytest.mark.parametrize('count', [0, 1])
    def test_needs_two_players(self, count):
        assert self.schedule(count) == []

    @pytest.mark.parametrize('count', [2, 3, 4, 5, 7, 8])
    def test_everyone_plays_everyone_home_and_away(self, count):
        real = [m for m in self.schedule(count) if not m.is_bye]
        pairs = Counter((m.player1_id, m.player2_id) for m in real)
        ids = range(1, count + 1)
        assert pairs == Counter((a, b) for a in ids for b in ids if a != b)

    @pytest.mark.parametrize('count', [4, 5, 8])
    def test_single_round_robin_plays_each_pair_once(self, count):
        real = [m for m in self.schedule(count, double=False) if not m.is_bye]
        pairs = Counter(frozenset((m.player1_id, m.player2_id)) for m in real)
        assert len(pairs) == count * (count - 1) // 2
        assert set(pairs.values()) == {1}

    @pytest.mark.parametrize('count', [4, 5, 7, 8])
    def test_every_player_has_exactly_one_slot_each_week(self, count):
        weeks = {}
        for m in self.schedule(count):
            slots = weeks.setdefault(m.scheduled_date, [])
            slots += [p for p in (m.player1_id, m.player2_id) if p is not None]
        assert all(sorted(slots) == list(range(1, count + 1)) for slots in weeks.values())

        dates = sorted(weeks)
        assert dates[0] == START
        assert all(b - a == timedelta(weeks=1) for a, b in pairwise(dates))

    def test_odd_count_gives_each_player_equal_byes(self):
        byes = [m for m in self.schedule(5) if m.is_bye]
        assert all(m.player2_id is None for m in byes)
        assert Counter(m.player1_id for m in byes) == dict.fromkeys(range(1, 6), 2)

    def test_weekly_matches_start_on_monday(self):
        assert {m.scheduled_date.weekday() for m in self.schedule(4, is_weekly=True)} == {0}

    def test_match_fields(self):
        for m in self.schedule(4, race=5):
            assert (m.session_id, m.division_id, m.race, m.completed) == (7, 42, 5, False)
