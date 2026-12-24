"""Every email to a player has a link that turns that kind of email off without signing in."""

import asyncio
import re

import pytest

from models import Player
from services import scheduler
from services.auth import create_jwt
from tests.conftest import games


@pytest.fixture
def outbox(league, monkeypatch):
    """Collects emails as (address, html) instead of sending them."""
    sent = []

    async def fake_send(message):
        recipient = message.recipients[0]
        sent.append((getattr(recipient, 'email', recipient), message.body))

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr(scheduler, 'engine', league.session.get_bind())
    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)
    return sent


def announce(league, recipient_type='league', **fields):
    data = {'subject': 'Hi', 'body': 'Hello', 'recipient_type': recipient_type, 'send_email': True}
    return league.call('POST', '/messages/', league.admin, {**data, **fields})


def token_in(html):
    return re.search(r'/unsubscribe\?token=([^"]+)"', html).group(1)


def settings(league, player):
    league.session.expire_all()
    saved = league.session.get(Player, player.player_id)
    return saved.email_notifications, saved.match_reminders


def test_announcement_link_turns_off_notifications_only(league, outbox):
    alice, bob = league.player('Alice'), league.player('Bob')
    announce(league)
    token = token_in(dict(outbox)['alice@example.com'])

    # Opening the link changes nothing, because mail scanners open links too.
    seen = league.call('GET', f'/unsubscribe/?token={token}', None)
    assert seen.json() == {'kind': 'notifications', 'subscribed': True}
    assert settings(league, alice) == (True, True)

    saved = league.call('POST', '/unsubscribe/', None, {'token': token})
    assert saved.json() == {'kind': 'notifications', 'subscribed': False}
    assert settings(league, alice) == (False, True)
    assert settings(league, bob) == (True, True)

    outbox.clear()
    announce(league)
    assert [address for address, _ in outbox] == ['bob@example.com']

    league.call('POST', '/unsubscribe/', None, {'token': token, 'subscribed': True})
    assert settings(league, alice) == (True, True)


def test_reminder_link_turns_off_reminders_only(league, outbox):
    alice = league.player('Alice')
    league.match(alice, league.player('Bob'))
    asyncio.run(scheduler.send_match_reminders())
    token = token_in(dict(outbox)['alice@example.com'])
    league.call('POST', '/unsubscribe/', None, {'token': token})
    assert settings(league, alice) == (True, False)


def test_no_reminders_for_a_match_marked_as_not_played(league, outbox):
    league.match(league.player('Alice'), league.player('Bob'), incompleted=True)
    asyncio.run(scheduler.send_match_reminders())
    assert outbox == []


def test_no_reminders_for_a_session_that_ended(league, outbox):
    alice, bob = league.player('Alice'), league.player('Bob')
    league.match(alice, bob)
    league.free.active = False
    league.session.add(league.free)
    league.session.commit()
    asyncio.run(scheduler.send_match_reminders())
    assert outbox == []

    league.match(alice, bob, session_id=None)
    asyncio.run(scheduler.send_match_reminders())
    assert {address for address, _ in outbox} == {'alice@example.com', 'bob@example.com'}


def test_score_mismatch_emails_have_the_link(league, outbox):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    token = token_in(dict(outbox)['bob@example.com'])
    league.call('POST', '/unsubscribe/', None, {'token': token})
    assert settings(league, bob) == (False, True)


def test_an_email_link_cannot_be_used_to_sign_in_or_the_other_way_round(league, outbox):
    league.player('Alice')
    announce(league)
    headers = {'Authorization': f'Bearer {token_in(outbox[0][1])}'}
    assert league.client.get('/players/', headers=headers).status_code == 401

    sign_in = create_jwt(league.admin)
    assert league.call('POST', '/unsubscribe/', None, {'token': sign_in}).status_code == 400
    assert league.call('POST', '/unsubscribe/', None, {'token': 'nonsense'}).status_code == 400


def test_no_reminders_for_a_match_with_a_removed_player(league, outbox):
    alice, bob, cara = (league.player(name) for name in ('Alice', 'Bob', 'Cara'))
    league.match(alice, bob)
    league.match(bob, cara)
    alice.deleted = True
    league.session.add(alice)
    league.session.commit()
    asyncio.run(scheduler.send_match_reminders())
    assert sorted(address for address, _ in outbox) == ['bob@example.com', 'cara@example.com']


def test_removed_players_are_not_emailed(league, outbox):
    alice, bob = league.player('Alice'), league.player('Bob')
    alice.deleted = True
    league.session.add(alice)
    league.session.commit()

    announce(league)
    announce(league, 'division', recipient_id=league.division.division_id)
    announce(league, 'player', player_ids=[alice.player_id, bob.player_id])
    assert [address for address, _ in outbox] == ['bob@example.com'] * 3
