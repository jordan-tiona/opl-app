from tests.conftest import games


def test_get_divisions_empty(client):
    response = client.get('/divisions/')
    assert response.status_code == 200
    assert response.json() == []


def test_get_divisions(client, sample_division):
    response = client.get('/divisions/')
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]['name'] == 'Division A'
    assert data[0]['active'] is True


def test_get_divisions_filter_active(client, sample_division):
    # Deactivate the division
    client.put(
        f'/divisions/{sample_division.division_id}/',
        json={'name': 'Division A', 'day_of_week': None, 'active': False},
    )
    response = client.get('/divisions/?active=true')
    assert response.status_code == 200
    assert len(response.json()) == 0

    response = client.get('/divisions/?active=false')
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_get_division_by_id(client, sample_division):
    response = client.get(f'/divisions/{sample_division.division_id}/')
    assert response.status_code == 200
    data = response.json()
    assert data['name'] == 'Division A'


def test_get_division_not_found(client):
    response = client.get('/divisions/999/')
    assert response.status_code == 404


def test_create_division(client):
    response = client.post(
        '/divisions/',
        json={'name': 'Division B', 'day_of_week': 2},
    )
    assert response.status_code == 200
    data = response.json()
    assert data['name'] == 'Division B'
    assert data['division_id'] is not None
    assert data['active'] is True


def test_update_division(client, sample_division):
    response = client.put(
        f'/divisions/{sample_division.division_id}/',
        json={'name': 'Division A - Updated', 'day_of_week': 3, 'active': True},
    )
    assert response.status_code == 200
    data = response.json()
    assert data['name'] == 'Division A - Updated'
    assert data['day_of_week'] == 3


def test_get_division_players(client, sample_division, sample_players):
    response = client.get(f'/divisions/{sample_division.division_id}/players/')
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 4


def test_add_player_to_division(client, sample_division):
    # Create a player first
    client.post(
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
    players = client.get('/players/').json()
    eve = next(p for p in players if p['email'] == 'eve@example.com')

    response = client.post(f'/divisions/{sample_division.division_id}/players/{eve["player_id"]}/')
    assert response.status_code == 200

    # Verify player is in division
    players_resp = client.get(f'/divisions/{sample_division.division_id}/players/')
    assert len(players_resp.json()) == 1


def test_add_player_to_division_duplicate(client, sample_division, sample_players):
    player = sample_players[0]
    response = client.post(f'/divisions/{sample_division.division_id}/players/{player.player_id}/')
    assert response.status_code == 409


def test_remove_player_from_division(client, sample_division, sample_players):
    player = sample_players[0]
    response = client.delete(
        f'/divisions/{sample_division.division_id}/players/{player.player_id}/'
    )
    assert response.status_code == 200

    players_resp = client.get(f'/divisions/{sample_division.division_id}/players/')
    assert len(players_resp.json()) == 3


def test_deleting_a_division_keeps_its_played_matches(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    result = games(*[(alice, bob, 1)] * 3)
    played, scored, unplayed = (league.match(alice, bob) for _ in range(3))
    league.admin_score(played, result)
    league.submit(scored, alice, result)

    url = f'/divisions/{league.division.division_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200

    history = league.call('GET', f'/matches/?player_id={alice.player_id}', alice).json()
    assert {m['match_id'] for m in history} == {played.match_id, scored.match_id}
    assert unplayed.match_id not in {m['match_id'] for m in history}

    # The session can still be changed, such as to end it, and the history stays
    body = {'name': 'No dues', 'match_time': None, 'active': False, 'dues': 0, 'division_ids': []}
    url = f'/sessions/{league.free.session_id}/'
    assert league.call('PUT', url, league.admin, body).status_code == 200
    history = league.call('GET', f'/matches/?player_id={alice.player_id}', alice).json()
    assert len(history) == 2
