"""How emails look, and the welcome email."""

from datetime import date, timedelta

import pytest

from services import email_service
from services.email_layout import GOLD, UI_URL, render_email
from services.scoring import league_now


@pytest.fixture
def outbox(monkeypatch):
    """Collects the messages instead of sending them."""
    sent = []

    async def fake_send(message):
        sent.append(message)

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)
    return sent


def welcome(league, player, who=None):
    return league.call('POST', f'/players/{player.player_id}/welcome/', who or league.admin)


def test_a_link_to_the_site_on_its_own_becomes_a_button():
    html = render_email('Hi', f'<p><a href="{UI_URL}/score/1">Check</a></p>')
    assert f'bgcolor="{GOLD}"' in html
    assert f'href="{UI_URL}/score/1">Check</a></td>' in html


@pytest.mark.parametrize(
    'content',
    [
        f'<p>Go <a href="{UI_URL}/help">here</a></p>',
        '<p><a href="https://example.com">Elsewhere</a></p>',
    ],
)
def test_other_links_stay_links_that_can_be_read_on_the_dark_background(content):
    html = render_email('Hi', content)
    assert f'bgcolor="{GOLD}"' not in html
    assert f'<a style="color: {GOLD}; text-decoration: underline" href=' in html


def test_styles_already_there_are_kept():
    assert '<p style="color: red">' in render_email('Hi', '<p style="color: red">x</p>')


def test_the_title_is_text():
    html = render_email('<b>evil.example</b>', '')
    assert '<b>' not in html
    assert 'evil.example' not in html


def test_welcome_email(league, outbox):
    assert welcome(league, league.player('Alice')).status_code == 200
    [message] = outbox
    assert message.subject == 'Welcome to CSOPL'
    # The address it comes from isn't read
    assert [getattr(r, 'email', r) for r in message.reply_to] == ['support@csopl.com']
    assert 'Hi Alice,' in message.body
    assert '/unsubscribe' not in message.body


@pytest.mark.parametrize(('days', 'shown'), [(1, True), (0, False), (-30, False)])
def test_welcome_says_when_the_session_starts_until_it_has(
    league, outbox, monkeypatch, days, shown
):
    start: date = league_now().date() + timedelta(days=days)
    monkeypatch.setattr(email_service, 'NEXT_SESSION_START', start)
    welcome(league, league.player('Alice'))
    assert ('The session starts' in outbox[0].body) is shown


@pytest.mark.parametrize(('days', 'shown'), [(0, True), (-1, False)])
def test_welcome_says_when_the_buy_in_is_due_until_then(league, outbox, monkeypatch, days, shown):
    due: date = league_now().date() + timedelta(days=days)
    monkeypatch.setattr(email_service, 'BUY_IN_DUE', due)
    welcome(league, league.player('Alice'))
    assert '$20 buy-in' in outbox[0].body
    assert (f'by {due:%A, %B} {due.day}' in outbox[0].body) is shown


def test_only_admins_can_send_it(league, outbox):
    alice = league.player('Alice')
    assert welcome(league, alice, alice).status_code == 403
    assert outbox == []


def test_it_needs_a_player_with_an_email(league, outbox):
    alice, bob = league.player('Alice'), league.player('Bob')
    alice.email, bob.deleted = '', True
    league.session.add_all([alice, bob])
    league.session.commit()
    assert welcome(league, alice).status_code == 400
    assert welcome(league, bob).status_code == 404
    assert outbox == []


@pytest.mark.parametrize(('name', 'value'), [('CSOPL_SMTP_PASSWORD', ''), ('DEMO_MODE', 'true')])
def test_it_is_not_sent_from_the_demo_or_without_a_mail_password(
    league, outbox, monkeypatch, name, value
):
    monkeypatch.setenv(name, value)
    # The demo refuses every change before it gets to the email
    assert welcome(league, league.player('Alice')).status_code in (403, 503)
    assert outbox == []


def test_the_admin_is_told_if_it_fails(league, monkeypatch):
    async def fail(_message):
        raise ConnectionError

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr('services.email_service.fm.send_message', fail)
    assert welcome(league, league.player('Alice')).status_code == 502
