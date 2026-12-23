import os
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

import jwt
import pytest
from sqlmodel import select

import routers.auth
import services.auth
from models import User

ADMIN_ONLY = [
    ('POST', '/players/', {'first_name': 'X', 'last_name': 'Y', 'phone': '', 'email': 'x@y.z'}),
    ('DELETE', '/players/{player}/', None),
    ('POST', '/divisions/', {'name': 'X'}),
    ('PUT', '/divisions/{division}/', {'name': 'X', 'day_of_week': 1, 'active': True}),
    ('DELETE', '/divisions/{division}/', None),
    ('POST', '/divisions/{division}/players/{player}/', None),
    ('DELETE', '/divisions/{division}/players/{player}/', None),
    ('POST', '/sessions/', {'name': 'X'}),
    ('PUT', '/sessions/{session}/', {'name': 'X', 'match_time': None, 'active': True}),
    ('DELETE', '/sessions/{session}/', None),
    (
        'POST',
        '/matches/schedule-round-robin/',
        {'session_id': 1, 'start_date': '2026-03-03T00:00:00'},
    ),
    ('PUT', '/matches/{match}/', []),
    ('PUT', '/matches/{match}/rescore/', []),
    ('PATCH', '/matches/{match}/incompleted/', None),
    ('GET', '/matches/{match}/submissions/', None),
    ('PUT', '/matches/{match}/submissions/1/accept/', None),
    ('DELETE', '/matches/{match}/', None),
    ('GET', '/payments/pending/', None),
    ('PATCH', '/payments/{match}/{player}/confirm/', None),
]


@pytest.mark.parametrize(('method', 'url', 'body'), ADMIN_ONLY)
def test_admin_endpoints_reject_everyone_else(league, method, url, body):
    alice, bob = league.player('Alice'), league.player('Bob')
    url = url.format(
        player=alice.player_id,
        division=league.division.division_id,
        session=league.free.session_id,
        match=league.match(alice, bob).match_id,
    )
    assert league.call(method, url, alice, body).status_code == 403
    assert league.call(method, url, None, body).status_code == 401


@pytest.mark.parametrize('secret', ['', ' '])
def test_the_api_does_not_start_without_a_secret(secret):
    # In its own process, because the secret is read on import. Blank rather than unset, so
    # that opl-api/.env can't fill it in.
    result = subprocess.run(
        [sys.executable, '-c', 'import main'],
        cwd=Path(__file__).parent.parent,
        env={**os.environ, 'JWT_SECRET': secret},
        capture_output=True,
        text=True,
    )
    assert result.returncode != 0
    assert "JWT_SECRET isn't set" in result.stderr


@pytest.mark.parametrize('url', ['/players/', '/divisions/', '/sessions/', '/matches/?player_id=1'])
def test_reading_needs_a_login(league, url):
    assert league.call('GET', url, None).status_code == 401
    assert league.call('GET', url, league.player('Alice')).status_code == 200


def test_players_can_edit_only_their_own_contact_details(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    body = {
        'first_name': 'Alicia',
        'last_name': 'Test',
        'phone': '555-9999',
        'email': 'new@example.com',
        'rating': 2000,
        'games_played': 0,
    }
    assert league.call('PUT', f'/players/{bob.player_id}/', alice, body).status_code == 403
    assert league.call('PUT', f'/players/{alice.player_id}/', alice, body).status_code == 200
    assert (alice.first_name, alice.phone) == ('Alicia', '555-9999')
    assert (alice.rating, alice.email) == (600, 'alice@example.com')


@pytest.mark.parametrize('problem', ['expired', 'wrong secret', 'garbage', 'unknown user'])
def test_bad_tokens_are_rejected(league, problem):
    secret = 'test-secret-that-is-at-least-32-bytes'
    expires = datetime.now(UTC) + timedelta(hours=-1 if problem == 'expired' else 1)
    user_id = 999 if problem == 'unknown user' else league.admin.user_id
    token = jwt.encode(
        {'user_id': user_id, 'is_admin': True, 'exp': expires},
        'another-secret-that-is-32-bytes-long' if problem == 'wrong secret' else secret,
        algorithm='HS256',
    )
    if problem == 'garbage':
        token = 'not-a-token'
    response = league.client.get('/auth/me', headers={'Authorization': f'Bearer {token}'})
    assert response.status_code == 401


def google_login(league, monkeypatch, email):
    info = {'email': email, 'sub': 'google-1', 'name': 'From Google'}
    monkeypatch.setattr(routers.auth, 'verify_google_token', lambda _: info)
    return league.client.post('/auth/login', json={'credential': 'checked by the fake'})


def test_google_login_returns_a_working_token(league, monkeypatch):
    alice = league.player('Alice')
    response = google_login(league, monkeypatch, alice.email)
    assert response.status_code == 200
    headers = {'Authorization': f'Bearer {response.json()["token"]}'}
    me = league.client.get('/auth/me', headers=headers).json()
    assert me['player_id'] == alice.player_id
    assert me['is_admin'] is False


def test_unknown_google_accounts_are_refused(league, monkeypatch):
    assert google_login(league, monkeypatch, 'stranger@example.com').status_code == 403
    assert league.session.exec(select(User).where(User.google_id.is_not(None))).all() == []


def test_demo_login_is_off_outside_demo_mode(league):
    assert league.client.post('/auth/demo-login', json={'role': 'admin'}).status_code == 404


def test_malformed_google_credential_is_a_401(league, monkeypatch):
    def reject(*args, **kwargs):  # stands in for Google's check, which needs the network
        raise ValueError('Wrong number of segments')

    monkeypatch.setattr(services.auth.id_token, 'verify_oauth2_token', reject)
    response = league.client.post('/auth/login', json={'credential': 'garbage'})
    assert response.status_code == 401


def test_sign_in_lasts_thirty_days(league):
    token = league.headers(league.player('Alice'))['Authorization'].removeprefix('Bearer ')
    expires = jwt.decode(token, options={'verify_signature': False})['exp']
    days = (datetime.fromtimestamp(expires, UTC) - datetime.now(UTC)).total_seconds() / 86400
    assert 29.9 < days <= 30


def test_removing_a_player_signs_them_out_right_away(league, monkeypatch):
    alice = league.player('Alice')
    signed_in = league.headers(alice)
    assert league.client.get('/players/', headers=signed_in).status_code == 200
    assert league.call('DELETE', f'/players/{alice.player_id}/', league.admin).status_code == 200
    assert league.client.get('/players/', headers=signed_in).status_code == 401
    assert google_login(league, monkeypatch, alice.email).status_code == 403


def test_a_player_added_back_can_sign_in_again(league, monkeypatch):
    alice = league.player('Alice')
    league.call('DELETE', f'/players/{alice.player_id}/', league.admin)
    again = {'first_name': 'Alice', 'last_name': 'Test', 'phone': '', 'email': alice.email}
    assert league.call('POST', '/players/', league.admin, again).status_code == 200
    response = google_login(league, monkeypatch, alice.email)
    assert response.status_code == 200
    headers = {'Authorization': f'Bearer {response.json()["token"]}'}
    assert league.client.get('/players/', headers=headers).status_code == 200


def test_accepting_the_league_rules_is_recorded(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    assert league.call('GET', '/auth/me', alice).json()['rules_accepted_at'] is None

    before = datetime.now(UTC).replace(tzinfo=None)
    response = league.call('POST', '/auth/accept-rules', alice)
    assert response.status_code == 200
    accepted = datetime.fromisoformat(response.json()['rules_accepted_at'])
    assert before - timedelta(seconds=1) <= accepted <= datetime.now(UTC).replace(tzinfo=None)
    assert league.call('GET', '/auth/me', alice).json()['rules_accepted_at'] is not None
    # Only for the player who agreed
    assert league.call('GET', '/auth/me', bob).json()['rules_accepted_at'] is None


def test_accepting_the_league_rules_needs_a_login(league):
    assert league.call('POST', '/auth/accept-rules', None).status_code in (401, 403)
