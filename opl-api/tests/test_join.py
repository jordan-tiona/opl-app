"""Anyone can ask to join. The request is emailed to the league, so the address stays private."""

from html import unescape

import pytest

import routers.join

REQUEST = {
    'name': "Alice *O'Brien-Smith*",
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
    text = unescape(html)
    for value in ("Alice *O'Brien-Smith*", 'alice@gmail.com', '719-555-0100'):
        assert value in text


@pytest.mark.parametrize('phone', ['719-555-0100 / 719-555-0101', 'n/a', '719.555.0100 ext. 2'])
def test_phone_numbers_can_be_written_in_any_way(league, outbox, phone):
    assert league.call('POST', '/join/', None, {**REQUEST, 'phone': phone}).status_code == 200
    assert phone in unescape(outbox[0][1])


def test_spam_is_refused(league, outbox, monkeypatch):
    async def fails(_token):
        return False

    monkeypatch.setattr(routers.join, 'verify_recaptcha', fails)
    assert league.call('POST', '/join/', None, REQUEST).status_code == 400
    assert outbox == []


@pytest.mark.parametrize(
    'change',
    [
        {'name': '  '},
        {'phone': ''},
        {'email': 'alice'},
        {'name': 'a' * 101},
        {'name': '[Hi](https://evil.example)'},
        {'phone': 'evil.example'},
    ],
)
def test_incomplete_requests_are_refused(league, outbox, change):
    assert league.call('POST', '/join/', None, {**REQUEST, **change}).status_code == 422
    assert outbox == []
