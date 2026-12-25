from datetime import timedelta

import pytest
from sqlmodel import select

from models import Message, MessageRecipient, User
from models import Session as LeagueSession
from services.conduct import Outbox, give_strike
from services.scoring import league_now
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


def remove(league, player):
    url = f'/players/{player.player_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    league.session.expire_all()


def test_removing_a_player_gives_their_opponents_byes(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    now, week = league_now(), timedelta(weeks=1)
    result = games(*[(alice, bob, 1)] * 3)

    this_week, next_week = league.match(alice, bob), league.match(bob, alice, scheduled_date=now + week)
    own_bye = league.match(alice, None, scheduled_date=now + week)

    played = league.match(alice, bob, scheduled_date=now - week)
    league.admin_score(played, result)
    missed = league.match(alice, bob, scheduled_date=now - week)
    waiting = league.match(alice, bob, league.paid)
    for player in (alice, bob):
        league.submit(waiting, player, result)
    past_bye = league.match(alice, None, scheduled_date=now - week)
    ended = league._save(LeagueSession(name='Ended', active=False))
    over = league.match(alice, bob, ended)

    remove(league, alice)
    for match in (this_week, next_week):
        assert (match.is_bye, match.player1_id, match.player2_id) == (True, bob.player_id, None)
    assert own_bye.deleted is True
    for match in (played, missed, waiting, over):
        assert (match.is_bye, match.deleted) == (False, False)
    assert (past_bye.is_bye, past_bye.deleted) == (True, False)

    told = league.session.exec(
        select(Message.subject)
        .join(MessageRecipient, MessageRecipient.message_id == Message.message_id)
        .where(MessageRecipient.player_id == bob.player_id)
    ).all()
    assert told == ['Alice Test has left the league']


def test_removing_a_strike_does_not_bring_back_a_removed_player(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    for _ in range(3):
        strike = give_strike(
            league.session, alice.player_id, 'x', Outbox(), match_id=match.match_id
        )
        league.session.commit()
    assert match.is_bye is True

    remove(league, alice)
    url = f'/strikes/{strike.strike_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    league.session.expire_all()
    assert (match.is_bye, match.player1_id) == (True, bob.player_id)

    # Nor does making the session active again, which looks for removed strikes too
    for active in (False, True):
        body = {'name': 'No dues', 'match_time': None, 'active': active, 'dues': 0}
        url = f'/sessions/{league.free.session_id}/'
        assert league.call('PUT', url, league.admin, body).status_code == 200
    league.session.expire_all()
    assert (match.is_bye, match.player1_id) == (True, bob.player_id)


def test_removed_players_get_no_strike_emails(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    for player in (alice, bob):
        league.submit(match, player, games(*[(player, alice if player is bob else bob, 1)] * 3))
    remove(league, alice)
    outbox = Outbox()
    for player in (alice, bob):
        for _ in range(3):
            give_strike(league.session, player.player_id, 'x', outbox, match_id=match.match_id)
    assert {address for address, *_ in outbox.emails} == {'bob@example.com', 'admin@csopl.com'}


def test_payment_names_are_only_for_the_player_and_admins(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    url = f'/players/{alice.player_id}/'
    saved = league.call('PUT', url, alice, {'cashapp_name': ' $alicepool ', 'venmo_name': None})
    assert saved.status_code == 200
    assert (saved.json()['cashapp_name'], saved.json()['venmo_name']) == ('$alicepool', '')

    assert league.call('GET', url, league.admin).json()['cashapp_name'] == '$alicepool'
    assert league.call('GET', url, bob).json()['cashapp_name'] == ''
    for path in ('/players/', f'/divisions/{league.division.division_id}/players/'):
        shown = league.call('GET', path, bob).json()
        assert {p['cashapp_name'] for p in shown} == {''}

    assert league.call('PUT', url, bob, {'cashapp_name': 'x'}).status_code == 403
    assert league.call('PUT', url, alice, {'zelle_name': 'x' * 101}).status_code == 400
