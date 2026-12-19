"""League points, as published in about.md."""

import pytest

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
