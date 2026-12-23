import pytest
from sqlmodel import select

from models import User
from tests.conftest import games


def test_get_players_empty(client):
    response = client.get('/players/')
    assert response.status_code == 200
    assert response.json() == []


def test_get_players(client, sample_players):
    response = client.get('/players/')
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 4


def test_get_player_by_id(client, sample_players):
    player = sample_players[0]
    response = client.get(f'/players/{player.player_id}/')
    assert response.status_code == 200
    data = response.json()
    assert data['first_name'] == 'Alice'
    assert data['last_name'] == 'Smith'
    assert data['rating'] == 700


def test_get_player_not_found(client):
    response = client.get('/players/999/')
    assert response.status_code == 404


def test_create_player(client):
    response = client.post(
        '/players/',
        json={
            'first_name': 'Eve',
            'last_name': 'Wilson',
            'rating': 650,
            'games_played': 0,
            'phone': '555-0005',
            'email': 'eve@example.com',
        },
    )
    assert response.status_code == 200

    assert response.json()['player_id']

    players = client.get('/players/').json()
    created = [p for p in players if p['email'] == 'eve@example.com']
    assert len(created) == 1
    assert created[0]['first_name'] == 'Eve'
    assert created[0]['rating'] == 650


def test_update_player(client, sample_players):
    player = sample_players[0]
    response = client.put(
        f'/players/{player.player_id}/',
        json={
            'first_name': 'Alice',
            'last_name': 'Johnson',
            'rating': 750,
            'games_played': 10,
            'phone': '555-0001',
            'email': 'alice@example.com',
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data['last_name'] == 'Johnson'
    assert data['rating'] == 750


# --- Sign-in ---


def create(league, email, name='Cara'):
    body = {'first_name': name, 'last_name': 'Test', 'phone': '', 'email': email}
    return league.call('POST', '/players/', league.admin, body)


def login_of(league, player_id):
    user = league.session.exec(select(User).where(User.player_id == player_id)).first()
    return user and user.email


def google_login(league, monkeypatch, email):
    monkeypatch.setattr(
        'routers.auth.verify_google_token', lambda _: {'email': email, 'sub': 'google-id'}
    )
    return league.call('POST', '/auth/login', None, {'credential': 'x'})


@pytest.mark.parametrize(
    ('added_as', 'google_says'),
    [('Cara.Test@Gmail.com ', 'cara.test@gmail.com'), ('cara.test@gmail.com', 'Cara.Test@gmail.com')],
)
def test_sign_in_ignores_capitals_in_the_email(league, monkeypatch, added_as, google_says):
    player_id = create(league, added_as).json()['player_id']
    response = google_login(league, monkeypatch, google_says)
    assert response.status_code == 200
    assert response.json()['user']['player_id'] == player_id


def test_logins_saved_with_capitals_still_work(league, monkeypatch):
    alice = league.player('Alice')
    login = league.session.exec(select(User).where(User.player_id == alice.player_id)).one()
    login.email = 'Old.Login@Gmail.com'
    league.session.add(login)
    league.session.commit()
    assert google_login(league, monkeypatch, 'old.login@gmail.com').status_code == 200
    assert google_login(league, monkeypatch, 'stranger@gmail.com').status_code == 403


def test_a_deleted_player_can_be_added_again(league):
    old = create(league, 'cara@example.com').json()['player_id']
    league.call('DELETE', f'/players/{old}/', league.admin)
    new = create(league, 'cara@example.com').json()['player_id']
    assert login_of(league, new) == 'cara@example.com'
    assert login_of(league, old) is None


def test_saving_a_player_restores_a_missing_login(league):
    alice = league.player('Alice')
    login = league.session.exec(select(User).where(User.player_id == alice.player_id)).one()
    login.player_id = None
    league.session.add(login)
    league.session.commit()
    league.call('PUT', f'/players/{alice.player_id}/', league.admin, {'email': alice.email})
    assert login_of(league, alice.player_id) == 'alice@example.com'


def test_players_without_an_email_get_a_login_once_they_have_one(league):
    ids = [create(league, '').json()['player_id'] for _ in range(2)]
    assert [login_of(league, i) for i in ids] == [None, None]
    for i in ids:
        email = f'player{i}@example.com'
        assert league.call('PUT', f'/players/{i}/', league.admin, {'email': email}).status_code == 200
        assert login_of(league, i) == email


def test_two_players_cannot_share_an_email(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    assert create(league, 'ALICE@example.com').status_code == 400
    response = league.call(
        'PUT', f'/players/{bob.player_id}/', league.admin, {'email': 'alice@example.com'}
    )
    assert response.status_code == 400
    assert login_of(league, alice.player_id) == 'alice@example.com'
    assert login_of(league, bob.player_id) == 'bob@example.com'


def test_changing_an_email_moves_the_login(league):
    alice = league.player('Alice')
    url = f'/players/{alice.player_id}/'
    league.call('PUT', url, league.admin, {'email': 'New@Example.com'})
    assert login_of(league, alice.player_id) == 'new@example.com'
    league.call('PUT', url, league.admin, {'email': ''})
    assert login_of(league, alice.player_id) is None


def test_clearing_an_email_cuts_off_the_login_but_keeps_the_matches(league, monkeypatch):
    alice, bob = league.player('Alice'), league.player('Bob')
    league.admin_score(league.match(alice, bob), games(*[(alice, bob, 1)] * 3))
    history = f'/matches/?player_id={alice.player_id}'
    standings = f'/sessions/{league.free.session_id}/standings/'
    before = [league.call('GET', url, bob).json() for url in (history, standings)]

    headers = league.headers(alice)
    assert league.client.get('/payments/methods/', headers=headers).status_code == 200
    url = f'/players/{alice.player_id}/'
    league.call('PUT', url, league.admin, {'email': ''})
    assert league.client.get('/payments/methods/', headers=headers).status_code == 401
    assert google_login(league, monkeypatch, 'alice@example.com').status_code == 403
    assert [league.call('GET', url, bob).json() for url in (history, standings)] == before

    # Adding it back restores the same login
    league.call('PUT', url, league.admin, {'email': 'alice@example.com'})
    assert league.client.get('/payments/methods/', headers=headers).status_code == 200


def test_a_new_email_cuts_off_whoever_used_the_old_one(league, monkeypatch):
    alice = league.player('Alice')
    url = f'/players/{alice.player_id}/'
    headers = league.headers(alice)
    league.call('PUT', url, league.admin, {'email': 'Alice@Example.com'})  # the same one
    assert league.client.get('/players/', headers=headers).status_code == 200

    league.call('PUT', url, league.admin, {'email': 'new@example.com'})
    assert league.client.get('/players/', headers=headers).status_code == 401
    assert google_login(league, monkeypatch, 'alice@example.com').status_code == 403
    signed_in = google_login(league, monkeypatch, 'new@example.com').json()
    assert signed_in['user']['player_id'] == alice.player_id


def test_moving_a_player_to_another_login_cuts_off_the_old_one(league, monkeypatch):
    alice, old = league.player('Alice'), league.player('Old')
    league.call('DELETE', f'/players/{old.player_id}/', league.admin)
    headers = league.headers(alice)
    league.call('PUT', f'/players/{alice.player_id}/', league.admin, {'email': 'old@example.com'})
    assert league.client.get('/players/', headers=headers).status_code == 401
    assert google_login(league, monkeypatch, 'alice@example.com').status_code == 403
    assert google_login(league, monkeypatch, 'old@example.com').json()['user']['player_id'] == alice.player_id
