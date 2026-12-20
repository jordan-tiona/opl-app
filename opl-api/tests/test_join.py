"""Anyone can ask to join. The request is emailed to the league, so the address stays private."""

import pytest

import routers.join

REQUEST = {
    'name': 'Alice <b>Smith</b>',
    'email': 'alice@gmail.com',
    'phone': '719-555-0100',
    'recaptcha_token': 'token',
}


@pytest.fixture
def outbox(monkeypatch):
    sent = []

    async def fake_send(message):
        recipient = message.recipients[0]
        sent.append((getattr(recipient, 'email', recipient), message.body))

    async def passes(_token):
        return True

    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)
    monkeypatch.setattr(routers.join, 'verify_recaptcha', passes)
    return sent


def test_join_request_is_emailed_to_the_league(league, outbox):
    assert league.call('POST', '/join/', None, REQUEST).status_code == 200
    [(address, html)] = outbox
    assert address == 'joincsopl@csopl.com'
    assert 'Alice &lt;b&gt;Smith&lt;/b&gt;' in html
    assert 'alice@gmail.com' in html
    assert '719-555-0100' in html


def test_spam_is_refused(league, outbox, monkeypatch):
    async def fails(_token):
        return False

    monkeypatch.setattr(routers.join, 'verify_recaptcha', fails)
    assert league.call('POST', '/join/', None, REQUEST).status_code == 400
    assert outbox == []


@pytest.mark.parametrize(
    'change', [{'name': '  '}, {'phone': ''}, {'email': 'alice'}, {'name': 'a' * 101}]
)
def test_incomplete_requests_are_refused(league, outbox, change):
    assert league.call('POST', '/join/', None, {**REQUEST, **change}).status_code == 422
    assert outbox == []
