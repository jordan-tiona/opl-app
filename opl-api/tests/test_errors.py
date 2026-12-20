from main import ALLOWED_ORIGINS, app
from services.database import get_session

ORIGIN = ALLOWED_ORIGINS[0]


def test_server_errors_can_be_read_by_the_browser(client):
    def broken_session():
        raise RuntimeError('secret database details')

    app.dependency_overrides[get_session] = broken_session

    response = client.get('/sessions/', headers={'Origin': ORIGIN})

    assert response.status_code == 500
    assert response.json()['detail'] == 'Something went wrong on the server. Please try again.'
    assert response.headers['access-control-allow-origin'] == ORIGIN


def test_server_errors_are_logged(client, caplog):
    def broken_session():
        raise RuntimeError('the cause')

    app.dependency_overrides[get_session] = broken_session

    with caplog.at_level('ERROR', logger='uvicorn.error'):
        client.get('/sessions/')

    assert 'GET /sessions/' in caplog.text
    assert 'the cause' in caplog.text


def test_other_sites_are_still_not_allowed(client):
    response = client.get('/sessions/', headers={'Origin': 'https://example.com'})

    assert 'access-control-allow-origin' not in response.headers
