"""League points and tiebreakers, as published on the About page."""

from datetime import datetime, timedelta

import pytest

from models import Game, MatchScoreSubmission
from tests.conftest import games


def scores(league, query=''):
    url = f'/matches/scores/?session_id={league.free.session_id}{query}'
    return {s['player_id']: s['score'] for s in league.call('GET', url, league.admin).json()}


@pytest.mark.parametrize(
    ('loser_wins', 'winner_points', 'loser_points'), [(0, 3, 0), (1, 2, 0), (2, 2, 1)]
)
def test_points_for_a_match(league, loser_wins, winner_points, loser_points):
    alice, bob = league.player('Alice'), league.player('Bob')
    result = games(*[(bob, alice, 1)] * loser_wins, *[(alice, bob, 1)] * 3)
    league.admin_score(league.match(alice, bob), result)

    points = scores(league)
    assert points.get(alice.player_id, 0) == winner_points
    assert points.get(bob.player_id, 0) == loser_points


def test_points_add_up_across_matches(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    league.admin_score(league.match(alice, bob), games(*[(alice, bob, 1)] * 3))
    league.admin_score(
        league.match(bob, alice), games(*[(bob, alice, 1)] * 2, *[(alice, bob, 1)] * 3)
    )
    assert scores(league) == {alice.player_id: 5, bob.player_id: 1}


def test_ignores_unplayed_deleted_and_other_sessions(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    sweep = games(*[(alice, bob, 1)] * 3)
    league.match(alice, bob)
    league.admin_score(league.match(alice, bob, league.paid), sweep)
    deleted = league.match(alice, bob)
    league.admin_score(deleted, sweep)
    league.call('DELETE', f'/matches/{deleted.match_id}/', league.admin)
    assert scores(league) == {}


def order(league):
    url = f'/matches/scores/?session_id={league.free.session_id}'
    return [s['player_id'] for s in league.call('GET', url, league.admin).json()]


@pytest.fixture
def play(league):
    """Play a match, each one a day after the last."""
    start = datetime(2026, 1, 1)
    played = []

    def _play(winner, loser, loser_wins):
        match = league.match(winner, loser)
        result = games(*[(loser, winner, 1)] * loser_wins, *[(winner, loser, 1)] * 3)
        assert league.admin_score(match, result).status_code == 200
        for game in league.session.query(Game).filter(Game.match_id == match.match_id):
            game.played_date = start + timedelta(days=len(played))
        league.session.commit()
        played.append(match)
        return match

    return _play


def ids(*players):
    return [p.player_id for p in players]


def test_tie_goes_to_the_better_record(league, play):
    """Rating doesn't matter, and neither does having got there first."""
    alice = league.player('Alice', rating=500)
    bob, cara = league.player('Bob', rating=900), league.player('Cara')
    play(bob, cara, 1)
    play(cara, bob, 2)  # Bob: 3 points, 1-1
    play(alice, cara, 0)  # Alice: 3 points, 1-0
    assert order(league)[:2] == ids(alice, bob)


def test_three_way_tie_where_everyone_beat_someone(league, play):
    alice, bob = league.player('Alice', rating=900), league.player('Bob')
    cara = league.player('Cara')
    play(bob, alice, 1)
    play(cara, bob, 1)
    play(alice, cara, 1)
    assert scores(league) == dict.fromkeys(ids(alice, bob, cara), 2)
    # Nobody is ahead head to head, so it comes down to who got there first
    assert order(league) == ids(bob, cara, alice)


def test_head_to_head_beats_getting_there_first(league, play):
    alice, bob = league.player('Alice'), league.player('Bob')
    cara, dan = league.player('Cara'), league.player('Dan')
    play(alice, cara, 1)
    play(dan, bob, 1)
    play(bob, alice, 1)  # Both will be 1-1 with 2 points; Alice was there first
    assert order(league)[1:3] == ids(bob, alice)


def test_split_matches_go_to_who_got_there_first(league, play):
    alice, bob = league.player('Alice'), league.player('Bob', rating=900)
    play(alice, bob, 1)
    play(bob, alice, 1)
    assert order(league) == ids(alice, bob)


def test_getting_there_first_ignores_when_dues_were_confirmed(league, play):
    alice, bob = league.player('Alice'), league.player('Bob')
    cara, dan = league.player('Cara'), league.player('Dan')
    bobs_match, alices_match = play(bob, dan, 1), play(alice, cara, 1)
    assert order(league)[:2] == ids(bob, alice)

    for match, day in ((bobs_match, 9), (alices_match, 8)):
        league.session.add(
            MatchScoreSubmission(
                match_id=match.match_id,
                submitted_by_player_id=match.player1_id,
                games_json='[]',
                submitted_at=datetime(2026, 1, day),
            )
        )
    league.session.commit()
    assert order(league)[:2] == ids(alice, bob)


def test_standings_include_records_and_players_without_points(league, play):
    alice, bob = league.player('Alice'), league.player('Bob')
    play(alice, bob, 0)
    league.match(alice, None, completed=True)  # a bye isn't a win
    url = f'/matches/scores/?session_id={league.free.session_id}'
    assert league.call('GET', url, league.admin).json() == [
        {'player_id': alice.player_id, 'score': 3, 'wins': 1, 'losses': 0},
        {'player_id': bob.player_id, 'score': 0, 'wins': 0, 'losses': 1},
    ]
