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
        assert calculate_rating_change(winner_games, loser_games, balls, 8) == expected

    @pytest.mark.parametrize(
        ('balls', 'loser_weight', 'bonus'),
        [
            (3, 4, 6),
            (3, 6, 4),
            (3, 7, 3),
            (3, 12, 2),
            (1, 12, 1),
            (9, 6, 12),  # owing three, below zero
        ],
    )
    def test_balls_count_as_a_share_of_the_losers_weight(self, balls, loser_weight, bonus):
        assert calculate_rating_change(200, 200, balls, loser_weight) == (bonus, -bonus)

    @pytest.mark.parametrize('weight', range(4, 13))
    def test_a_shutout_is_worth_the_same_at_any_weight(self, weight):
        assert calculate_rating_change(200, 200, weight, weight) == (8, -8)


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

    def pair_counts(self, matches):
        return Counter(frozenset((m.player1_id, m.player2_id)) for m in matches if not m.is_bye)

    def matches_each(self, matches):
        return Counter(p for m in matches if not m.is_bye for p in (m.player1_id, m.player2_id))

    def test_a_short_session_has_no_rematches(self):
        matches = self.schedule(20, weeks=16)
        assert set(self.matches_each(matches).values()) == {16}
        assert set(self.pair_counts(matches).values()) == {1}
        dates = sorted({m.scheduled_date for m in matches})
        assert len(dates) == 16
        assert all(b - a == timedelta(weeks=1) for a, b in pairwise(dates))

    def test_an_odd_division_gives_byes_to_different_players(self):
        matches = self.schedule(19, weeks=16)
        byes = Counter(m.player1_id for m in matches if m.is_bye)
        assert len(byes) == 16 and set(byes.values()) == {1}
        assert Counter(self.matches_each(matches).values()) == {15: 16, 16: 3}
        assert set(self.pair_counts(matches).values()) == {1}

    def test_a_longer_session_adds_rematches_against_different_opponents(self):
        matches = self.schedule(10, weeks=13)
        pairs = self.pair_counts(matches)
        assert len(pairs) == 45  # everyone met everyone
        assert set(self.matches_each(matches).values()) == {13}
        rematches = Counter(p for pair, n in pairs.items() if n == 2 for p in pair)
        assert set(rematches.values()) == {4} and len(rematches) == 10
        assert set(pairs.values()) == {1, 2}

    def test_rematch_weeks_replay_whole_rounds(self):
        weeks = {}
        for m in self.schedule(10, weeks=12):
            weeks.setdefault(m.scheduled_date, set()).add(frozenset((m.player1_id, m.player2_id)))
        rounds = [weeks[d] for d in sorted(weeks)]
        first_cycle, rematches = rounds[:9], rounds[9:]
        assert all(r in first_cycle for r in rematches)
        assert len({frozenset(r) for r in rematches}) == 3

    def test_many_weeks_go_round_several_times(self):
        pairs = self.pair_counts(self.schedule(4, weeks=16))
        assert sorted(pairs.values()) == [5, 5, 5, 5, 6, 6]

    def test_weeks_overrides_double(self):
        assert len({m.scheduled_date for m in self.schedule(6, weeks=3, double=True)}) == 3

    def test_weekly_matches_start_on_monday(self):
        assert {m.scheduled_date.weekday() for m in self.schedule(4, is_weekly=True)} == {0}

    def test_match_fields(self):
        for m in self.schedule(4, race=5):
            assert (m.session_id, m.division_id, m.race, m.completed) == (7, 42, 5, False)
