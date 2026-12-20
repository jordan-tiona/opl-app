"""Signed-in players can write to the league, and the email says who it's from."""

import pytest

import routers.contact

MESSAGE = {
    'reason': 'Bug Report',
    'message': 'Scores <b>missing</b>\n![x](http://example.com/a.png)',
    'recaptcha_token': 'token',
}


@pytest.fixture
def outbox(monkeypatch):
    sent = []

    async def fake_send(message):
        recipient = message.recipients[0]
        sent.append((getattr(recipient, 'email', recipient), message.subject, message.body))

    async def passes(_token):
        return True

    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)
    monkeypatch.setattr(routers.contact, 'verify_recaptcha', passes)
    return sent


def test_the_email_says_who_sent_it(league, outbox):
    alice = league.player('Alice')
    assert league.call('POST', '/contact/', alice, MESSAGE).status_code == 200
    [(address, subject, html)] = outbox
    assert address == 'support@csopl.com'
    assert subject == 'Contact Form - Bug Report'
    assert 'Alice Test (alice@example.com)' in html
    assert 'Scores &lt;b&gt;missing&lt;/b&gt;<br>![x]' in html


def test_an_admin_without_a_player_can_write_too(league, outbox):
    assert league.call('POST', '/contact/', league.admin, MESSAGE).status_code == 200
    assert 'admin@csopl.com' in outbox[0][2]


def test_only_signed_in_users_can_write(league, outbox):
    assert league.call('POST', '/contact/', None, MESSAGE).status_code in (401, 403)
    assert outbox == []


def test_empty_messages_are_refused(league, outbox):
    alice = league.player('Alice')
    assert league.call('POST', '/contact/', alice, {**MESSAGE, 'message': ' '}).status_code == 422
    assert outbox == []
