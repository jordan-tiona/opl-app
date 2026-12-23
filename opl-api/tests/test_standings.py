"""League points and tiebreakers, as published on the About page."""

from datetime import datetime, timedelta

import pytest

from models import Game, MatchScoreSubmission
from services.scoring import LEAGUE_TZ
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
    deleted.deleted = True
    league.session.add(deleted)
    league.session.commit()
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
    league.match(alice, None, completed=True)  # a bye isn't a win, but earns points
    url = f'/matches/scores/?session_id={league.free.session_id}'
    assert league.call('GET', url, league.admin).json() == [
        {
            'player_id': alice.player_id,
            'score': 6,
            'wins': 1,
            'losses': 0,
            'byes': 1,
            'bye_points': 3,
        },
        {
            'player_id': bob.player_id,
            'score': 0,
            'wins': 0,
            'losses': 1,
            'byes': 0,
            'bye_points': 0,
        },
    ]


def standing(league, player):
    url = f'/matches/scores/?session_id={league.free.session_id}'
    return next(
        s
        for s in league.call('GET', url, league.admin).json()
        if s['player_id'] == player.player_id
    )


def test_a_bye_is_worth_your_average_to_the_nearest_point(league, play):
    alice, bob, cara = league.player('Alice'), league.player('Bob'), league.player('Cara')
    league.match(alice, None)
    play(alice, bob, 0)  # 3 points
    play(bob, alice, 0)  # 0 points: 1.5 a match rounds up to 2
    assert standing(league, alice) == {
        'player_id': alice.player_id,
        'score': 5,
        'wins': 1,
        'losses': 1,
        'byes': 1,
        'bye_points': 2,
    }

    play(alice, cara, 2)  # 2 points: 5 from 3 matches, 1.67, rounds to 2
    assert standing(league, alice)['bye_points'] == 2
    play(cara, alice, 0)  # 0 points: 5 from 4 matches, 1.25, rounds to 1
    assert standing(league, alice)['bye_points'] == 1
    assert standing(league, alice)['score'] == 6


def test_each_bye_counts(league, play):
    alice, bob = league.player('Alice'), league.player('Bob')
    play(alice, bob, 1)  # 2 points
    league.match(alice, None)
    league.match(alice, None, scheduled_date=datetime.now() - timedelta(weeks=1))
    assert standing(league, alice) == {
        'player_id': alice.player_id,
        'score': 6,
        'wins': 1,
        'losses': 0,
        'byes': 2,
        'bye_points': 4,
    }


def test_a_bye_before_any_match_is_worth_nothing_yet(league):
    alice = league.player('Alice')
    league.match(alice, None)
    assert standing(league, alice)['score'] == 0


def test_next_weeks_bye_does_not_count_yet(league, play):
    alice, bob = league.player('Alice'), league.player('Bob')
    play(alice, bob, 0)
    league.match(alice, None, scheduled_date=datetime.now() + timedelta(weeks=1))
    deleted = league.match(alice, None)
    deleted.deleted = True
    league.session.add(deleted)
    league.session.commit()
    assert standing(league, alice)['byes'] == 0


def session_standings(league, who=None):
    url = f'/sessions/{league.free.session_id}/standings/'
    return league.call('GET', url, who or league.admin)


def test_an_ended_sessions_standings_outlive_its_division_and_players(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    now = datetime.now(LEAGUE_TZ).replace(tzinfo=None)
    league.admin_score(league.match(alice, bob), games(*[(alice, bob, 1)] * 3))
    league.match(alice, None)
    league.match(bob, None, scheduled_date=now + timedelta(weeks=2))
    before = session_standings(league, bob).json()
    assert [(d['division_name'], len(d['standings'])) for d in before] == [('Tuesday', 2)]
    first, second = before[0]['standings']
    assert (first['first_name'], first['score'], first['wins'], first['byes']) == ('Alice', 6, 1, 1)
    assert (second['first_name'], second['score'], second['losses'], second['byes']) == ('Bob', 0, 1, 0)

    body = {'name': 'No dues', 'match_time': None, 'active': False, 'dues': 0}
    assert league.call('PUT', f'/sessions/{league.free.session_id}/', league.admin, body).status_code == 200
    league.call('DELETE', f'/divisions/{league.division.division_id}/', league.admin)
    league.call('DELETE', f'/players/{bob.player_id}/', league.admin)
    assert session_standings(league).json() == before


def set_active(league, active):
    body = {'name': 'No dues', 'match_time': None, 'active': active, 'dues': 0}
    url = f'/sessions/{league.free.session_id}/'
    assert league.call('PUT', url, league.admin, body).status_code == 200


def test_byes_after_a_session_ended_never_count(league, monkeypatch):
    alice, bob = league.player('Alice'), league.player('Bob')
    now = datetime.now(LEAGUE_TZ).replace(tzinfo=None)
    league.admin_score(league.match(alice, bob), games(*[(alice, bob, 1)] * 3))
    league.match(alice, None)  # the week it ends, which counts
    league.match(alice, None, scheduled_date=now + timedelta(weeks=2))

    set_active(league, False)
    before = session_standings(league).json()
    assert before[0]['standings'][0]['byes'] == 1

    monkeypatch.setattr('services.scoring.league_now', lambda: now + timedelta(weeks=3))
    monkeypatch.setattr('routers.session.league_now', lambda: now + timedelta(weeks=3))
    assert session_standings(league).json() == before
    assert standing(league, alice)['byes'] == 1

    # Saving it again doesn't move the end
    set_active(league, False)
    assert session_standings(league).json() == before

    # Ended by mistake
    set_active(league, True)
    assert standing(league, alice)['byes'] == 2


def test_session_standings_need_a_session_and_leave_out_unplayed_divisions(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    league.match(alice, bob)
    assert session_standings(league).json() == []
    assert league.call('GET', '/sessions/999/standings/', alice).status_code == 404
    assert league.call('GET', f'/sessions/{league.free.session_id}/standings/', None).status_code == 401
