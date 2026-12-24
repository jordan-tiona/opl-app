from datetime import datetime, timedelta

import pytest

from services.scoring import league_now
from tests.conftest import games


@pytest.mark.parametrize('dues', [10.5, -1])
def test_dues_must_be_whole_dollars(league, dues):
    body = {'name': 'Spring', 'dues': dues}
    assert league.call('POST', '/sessions/', league.admin, body).status_code == 422

    url = f'/sessions/{league.paid.session_id}/'
    body = {'name': 'Spring', 'match_time': None, 'active': True, 'dues': dues}
    assert league.call('PUT', url, league.admin, body).status_code == 422
    assert league.call('GET', '/sessions/', league.admin).status_code == 200


def set_match_time(league, match_time, update=False):
    body = {'name': 'No dues', 'match_time': match_time, 'active': True, 'dues': 0}
    url = f'/sessions/{league.free.session_id}/'
    return league.call('PUT', url, league.admin, {**body, 'update_existing_matches': update})


def test_changing_the_match_time_can_move_the_unplayed_matches(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    day = datetime(2027, 3, 2)
    unplayed, played = (league.match(alice, bob, scheduled_date=day) for _ in range(2))
    league.admin_score(played, games(*[(alice, bob, 1)] * 3))

    assert set_match_time(league, '19:30').json()['match_time'] == '19:30'
    assert unplayed.scheduled_date == day
    assert set_match_time(league, '19:30', update=True).status_code == 200
    assert (unplayed.scheduled_date, played.scheduled_date) == (day.replace(hour=19, minute=30), day)

    # An empty time is the same as none
    for empty in ('', None):
        set_match_time(league, '19:30', update=True)
        assert set_match_time(league, empty, update=True).json()['match_time'] is None
        assert unplayed.scheduled_date == day


@pytest.mark.parametrize('match_time', ['25:99', '7pm', ' '])
def test_the_match_time_must_be_a_time(league, match_time):
    for response in (
        set_match_time(league, match_time),
        league.call('POST', '/sessions/', league.admin, {'name': 'X', 'match_time': match_time}),
    ):
        assert response.status_code == 422
        assert response.json()['detail'][0]['msg'].startswith('Enter the match time')
    assert league.free.match_time is None


def test_ended_sessions_leave_the_active_list(league):
    created = league.call('POST', '/sessions/', league.admin, {'name': 'Spring'}).json()
    assert (created['dues'], created['active']) == (10, True)

    body = {'name': 'Spring', 'match_time': None, 'active': False, 'dues': 10}
    league.call('PUT', f'/sessions/{created["session_id"]}/', league.admin, body)

    def ids(query=''):
        sessions = league.call('GET', f'/sessions/{query}', league.admin).json()
        return {s['session_id'] for s in sessions}

    assert created['session_id'] in ids()
    assert created['session_id'] not in ids('?active=true')


@pytest.fixture
def divisions(league):
    """The league's own division, and a second one."""
    other = league.call('POST', '/divisions/', league.admin, {'name': 'Other'}).json()
    return league.division.division_id, other['division_id']


def set_divisions(league, division_ids):
    body = {'name': 'No dues', 'match_time': None, 'active': True, 'dues': 0}
    url = f'/sessions/{league.free.session_id}/'
    return league.call('PUT', url, league.admin, {**body, 'division_ids': division_ids})


def test_choosing_divisions(league, divisions):
    first, second = divisions
    body = {'name': 'Spring', 'division_ids': [second]}
    assert league.call('POST', '/sessions/', league.admin, body).json()['division_ids'] == [second]
    assert league.call('POST', '/sessions/', league.admin, {'name': 'X'}).json()['division_ids'] == []

    assert set_divisions(league, [first, second]).json()['division_ids'] == [first, second]
    assert set_divisions(league, None).json()['division_ids'] == [first, second]
    assert set_divisions(league, [first, 999]).status_code == 404

    league.call('DELETE', f'/divisions/{second}/', league.admin)
    assert set_divisions(league, [first]).json()['division_ids'] == [first]


def test_removing_a_division_drops_its_unplayed_matches(league, divisions):
    _, second = divisions
    match = league.match(league.player('Alice'), league.player('Bob'))
    assert set_divisions(league, [second]).json()['division_ids'] == [second]
    league.session.refresh(match)
    assert match.deleted is True


@pytest.mark.parametrize('completed', [True, False])
def test_a_division_that_has_played_cannot_be_removed(league, divisions, completed):
    alice, bob = league.player('Alice'), league.player('Bob')
    match, result = league.match(alice, bob), games(*[(alice, bob, 1)] * 3)
    if completed:
        league.admin_score(match, result)
    else:
        league.submit(match, alice, result)

    assert set_divisions(league, [divisions[1]]).status_code == 409
    sessions = league.call('GET', '/sessions/', league.admin).json()
    assert sessions[0]['division_ids'] == [divisions[0]]
    league.session.refresh(match)
    assert match.deleted is False


@pytest.mark.parametrize('what', ['session', 'division'])
def test_deleting_a_session_or_division_keeps_its_record(league, what):
    alice, bob = league.player('Alice'), league.player('Bob')
    now, week = league_now(), timedelta(weeks=1)
    result = games(*[(alice, bob, 1)] * 3)

    played = league.match(alice, bob, league.paid, scheduled_date=now - week)
    league.admin_score(played, result)
    not_played = league.match(alice, bob, league.paid, incompleted=True)
    past_bye = league.match(alice, None, league.paid, scheduled_date=now - week)
    waiting = league.match(alice, bob, league.paid)  # for dues
    for player in (alice, bob):
        league.submit(waiting, player, result)
    for player in (alice, bob):
        assert league.pay(waiting, player).status_code == 200
    kept = {m.match_id for m in (played, not_played, past_bye, waiting)}
    league.match(alice, bob, league.paid)
    league.match(alice, None, league.paid, scheduled_date=now + week)

    ids = {'session': league.paid.session_id, 'division': league.division.division_id}
    url = f'/{what}s/{ids[what]}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    history = league.call('GET', f'/matches/?player_id={alice.player_id}', alice).json()
    assert {m['match_id'] for m in history} == kept

    # The money they already sent still counts
    ratings = (alice.rating, bob.rating)
    for player in (alice, bob):
        assert league.confirm_payment(waiting, player).status_code == 200
    assert waiting.completed is True
    assert (alice.rating, bob.rating) != ratings


def test_dropping_the_dues_completes_the_matches_waiting_for_them(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    result = games(*[(alice, bob, 1)] * 3)
    second, first = (league.match(alice, bob, league.paid) for _ in range(2))
    for match in (first, second):
        for player in (alice, bob):
            assert league.submit(match, player, result).status_code == 200
    # The older one was created last
    first.scheduled_date -= timedelta(weeks=1)
    league.session.add(first)
    league.session.commit()

    unplayed, disputed = (league.match(alice, bob, league.paid) for _ in range(2))
    league.submit(disputed, alice, result)
    league.submit(disputed, bob, games(*[(bob, alice, 1)] * 3))

    def set_dues(dues):
        body = {'name': 'With dues', 'match_time': None, 'active': True, 'dues': dues}
        url = f'/sessions/{league.paid.session_id}/'
        assert league.call('PUT', url, league.admin, body).status_code == 200

    set_dues(5)
    assert (first.completed, second.completed) == (False, False)
    set_dues(0)
    assert (first.completed, second.completed) == (True, True)
    assert (unplayed.completed, disputed.completed) == (False, False)
    assert (first.player1_rating, first.winner_id) == (600, alice.player_id)
    assert second.player1_rating > 600


def test_deleting_a_session_ends_it_but_its_matches_can_be_described(league):
    url = f'/sessions/{league.free.session_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    assert league.free.active is False
    assert league.free.ended_at is not None

    def listed(query=''):
        sessions = league.call('GET', f'/sessions/{query}', league.admin).json()
        return {s['name'] for s in sessions}

    assert listed() == {'With dues'}
    assert listed('?include_deleted=true') == {'No dues', 'With dues'}
    assert listed('?include_deleted=true&active=true') == {'With dues'}


def test_session_dates_ignore_deleted_matches(league):
    league.player('Alice')
    league.player('Bob')
    for start in ('2026-03-03', '2026-05-05'):
        body = {'session_id': league.free.session_id, 'start_date': f'{start}T00:00:00'}
        league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    url = f'/sessions/{league.free.session_id}/'
    assert league.call('GET', url, league.admin).json()['start_date'] == '2026-05-05'
