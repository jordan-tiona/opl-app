"""What happens to a removed player's matches that weren't simply unplayed."""

from datetime import datetime, timedelta

import pytest

from services.conduct import Outbox, forfeit_session, give_strike
from services.scoring import league_now
from tests.conftest import games

WEEK = timedelta(weeks=1)


@pytest.fixture
def setup(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    return league, alice, bob, league.match(alice, bob)


def remove(league, player):
    url = f'/players/{player.player_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    league.session.expire_all()


def set_active(league, active):
    body = {'name': 'No dues', 'match_time': None, 'active': active, 'dues': 0}
    url = f'/sessions/{league.free.session_id}/'
    assert league.call('PUT', url, league.admin, body).status_code == 200
    league.session.expire_all()


def resolve(league, match, **body):
    return league.call('POST', f'/matches/{match.match_id}/resolve/', league.admin, body)


def to_settle(league):
    matches = league.call('GET', '/matches/to-settle/', league.admin).json()
    return [m['match_id'] for m in matches]


def is_bye_for(match, player):
    return (match.is_bye, match.deleted, match.player1_id) == (True, False, player.player_id)


@pytest.mark.parametrize('scored_by', ['bob', 'both'])
def test_a_match_with_a_score_waits_for_the_admin_when_a_player_leaves(setup, scored_by):
    league, alice, bob, match = setup
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    if scored_by == 'both':
        league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    assert to_settle(league) == []

    remove(league, alice)
    assert match.is_bye is False
    assert to_settle(league) == [match.match_id]
    assert resolve(league, match).status_code == 200
    league.session.expire_all()
    assert is_bye_for(match, bob)
    assert to_settle(league) == []


def test_the_admin_can_complete_a_match_when_a_player_left_without_paying(setup):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, league.paid)
    result = games(*[(bob, alice, 1)] * 3)
    for player in (alice, bob):
        league.submit(match, player, result)
    remove(league, alice)
    assert to_settle(league) == [match.match_id]
    assert league.admin_score(match, result).status_code == 200
    assert match.completed is True
    assert to_settle(league) == []


def test_a_match_voided_before_a_player_left_becomes_a_bye(setup):
    league, alice, bob, match = setup
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    resolve(league, match)
    not_played = league.match(alice, bob, incompleted=True)
    remove(league, alice)
    assert is_bye_for(match, bob)
    assert not_played.is_bye is False


def test_a_player_who_returns_gets_byes_against_ones_who_left(setup):
    league, alice, bob, this_week = setup
    next_week = league.match(alice, bob, scheduled_date=league_now() + WEEK)
    strikes = [
        give_strike(league.session, alice.player_id, 'x', Outbox(), match_id=this_week.match_id)
        for _ in range(3)
    ]
    league.session.commit()
    assert is_bye_for(next_week, bob)
    remove(league, bob)
    assert next_week.deleted is True

    url = f'/strikes/{strikes[0].strike_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    league.session.expire_all()
    for match in (this_week, next_week):
        assert is_bye_for(match, alice)
        assert match.forfeited_by_player_id == bob.player_id


def test_opponents_get_their_byes_once_a_session_is_active_again(setup):
    league, alice, bob, match = setup
    set_active(league, False)
    remove(league, alice)
    assert match.is_bye is False
    set_active(league, True)
    assert is_bye_for(match, bob)


def test_a_player_who_left_never_gets_a_bye(setup):
    league, alice, bob, match = setup
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    remove(league, alice)
    assert forfeit_session(league.session, bob, league.free.session_id, None, Outbox())
    league.session.commit()
    resolve(league, match)
    league.session.expire_all()
    assert (match.is_bye, match.incompleted) == (False, True)


def test_what_waits_for_the_admin(setup):
    league, alice, bob, _ = setup
    ended = league.match(alice, bob, league.paid, score_status='disputed')
    league.paid.active, league.paid.deleted = False, True
    league.session.add(league.paid)
    now = datetime.utcnow()
    voided = {'incompleted': True, 'dispute_outcome': 'voided'}
    recent = league.match(alice, bob, **voided, disputed_at=now - timedelta(days=6))
    league.match(alice, bob, **voided, disputed_at=now - timedelta(days=8))
    league.match(alice, bob, score_status='needs_review')
    league.match(alice, bob, incompleted=True)
    assert sorted(to_settle(league)) == [ended.match_id, recent.match_id]
    assert league.call('GET', '/matches/to-settle/', alice).status_code == 403


def test_removed_players_can_be_named_but_not_reached(setup):
    league, alice, bob, _ = setup
    remove(league, alice)

    def names(query=''):
        players = league.call('GET', f'/players/{query}', bob).json()
        return {p['first_name']: p['email'] for p in players}

    assert names() == {'Bob': 'bob@example.com'}
    assert names('?include_deleted=true') == {'Alice': '', 'Bob': 'bob@example.com'}
