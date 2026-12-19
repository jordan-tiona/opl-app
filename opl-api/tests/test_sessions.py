import pytest


@pytest.mark.parametrize('dues', [10.5, -1])
def test_dues_must_be_whole_dollars(league, dues):
    body = {'name': 'Spring', 'dues': dues}
    assert league.call('POST', '/sessions/', league.admin, body).status_code == 422

    url = f'/sessions/{league.paid.session_id}/'
    body = {'name': 'Spring', 'match_time': None, 'active': True, 'dues': dues}
    assert league.call('PUT', url, league.admin, body).status_code == 422
    assert league.call('GET', '/sessions/', league.admin).status_code == 200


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
