import asyncio
from datetime import datetime, timedelta

import pytest
from sqlmodel import select

from models import Forfeit, Match, MatchMessage, Message, MessageRecipient
from models import Session as LeagueSession
from services import scheduler
from services.conduct import Outbox, forfeit_session, reverse_forfeit
from services.scoring import LEAGUE_TZ


@pytest.fixture
def game(league):
    """A match this week between Alice and Bob."""
    alice, bob = league.player('Alice'), league.player('Bob')
    return league.match(alice, bob), alice, bob


def send(league, match, who, body='Tuesday at 7?'):
    return league.call('POST', f'/match-messages/{match.match_id}/', who, {'body': body})


def read(league, match, who):
    return league.call('GET', f'/match-messages/{match.match_id}/', who)


def chats(league, who):
    return league.call('GET', '/match-messages/', who).json()


def test_players_can_message_each_other(league, game):
    match, alice, bob = game
    assert send(league, match, alice, '  Tuesday at 7?  ').status_code == 200
    assert send(league, match, bob, 'Works for me').status_code == 200

    chat = read(league, match, alice).json()
    assert [(m['sender_id'], m['body']) for m in chat['messages']] == [
        (alice.player_id, 'Tuesday at 7?'),
        (bob.player_id, 'Works for me'),
    ]
    assert chat['is_open'] is True
    assert [p['name'] for p in chat['players']] == ['Alice Test', 'Bob Test']
    # Browsers need the offset to show the right local time.
    assert chat['messages'][0]['created_at'].endswith(('Z', '+00:00'))


@pytest.mark.parametrize('body', ['', '   ', 'x' * 1001])
def test_bad_messages_are_rejected(league, game, body):
    match, alice, _ = game
    assert send(league, match, alice, body).status_code == 422


def test_other_players_cannot_see_or_join_a_chat(league, game):
    match, alice, _ = game
    eve = league.player('Eve')
    send(league, match, alice)
    assert read(league, match, eve).status_code == 403
    assert send(league, match, eve).status_code == 403
    assert (
        league.call('PUT', f'/match-messages/{match.match_id}/read/?up_to=99', eve).status_code
        == 403
    )
    assert chats(league, eve) == []
    assert read(league, match, None).status_code == 401


def test_admins_can_read_a_chat_without_changing_it(league, game):
    match, alice, bob = game
    send(league, match, alice)
    assert len(read(league, match, league.admin).json()['messages']) == 1
    assert send(league, match, league.admin).status_code == 403
    league.call('PUT', f'/match-messages/{match.match_id}/read/?up_to=99', league.admin)
    assert chats(league, bob)[0]['unread_count'] == 1


@pytest.mark.parametrize(('weeks', 'is_open'), [(-1, False), (0, True), (1, True), (2, False)])
def test_chat_is_open_the_week_before_and_the_week_of_the_match(league, weeks, is_open):
    alice, bob = league.player('Alice'), league.player('Bob')
    today = datetime.now(LEAGUE_TZ).replace(tzinfo=None)
    match = league.match(alice, bob, scheduled_date=today + timedelta(weeks=weeks))
    assert send(league, match, alice).status_code == (200 if is_open else 400)
    assert read(league, match, alice).json()['is_open'] is is_open


def test_byes_and_deleted_matches_have_no_chat(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    bye = league.match(alice, None)
    deleted = league.match(alice, bob, deleted=True)
    assert send(league, bye, alice).status_code == 404
    assert send(league, deleted, alice).status_code == 404


def test_a_chat_stays_open_while_the_scores_do_not_match(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    last_week = datetime.now(LEAGUE_TZ).replace(tzinfo=None) - timedelta(weeks=1)
    match = league.match(alice, bob, scheduled_date=last_week, score_status='needs_review')
    assert read(league, match, alice).json()['is_open'] is True
    assert send(league, match, alice, 'Was game 3 mine?').status_code == 200

    match.score_status = 'confirmed'
    league.session.add(match)
    league.session.commit()
    assert send(league, match, alice).status_code == 400


def test_unread_counts(league, game):
    match, alice, bob = game
    first = send(league, match, alice).json()['message_id']
    send(league, match, alice, 'Or Thursday?')

    chat = chats(league, bob)[0]
    assert (chat['unread_count'], chat['opponent_name']) == (2, 'Alice Test')
    assert chat['last_message'] == 'Or Thursday?'
    assert chats(league, alice)[0]['unread_count'] == 0

    # A message that arrives after the player last looked stays unread.
    league.call('PUT', f'/match-messages/{match.match_id}/read/?up_to={first}', bob)
    assert chats(league, bob)[0]['unread_count'] == 1


def forfeit(league, player):
    """Take the player out of the session, as a third strike does."""
    session_id = league.free.session_id
    assert forfeit_session(league.session, player, session_id, None, Outbox())
    league.session.commit()


def test_a_forfeit_hides_only_the_chats_of_matches_that_became_byes(league, game):
    match, alice, bob = game
    cara = league.player('Cara')
    other = league.match(bob, cara)
    send(league, match, alice)
    send(league, other, cara)

    forfeit(league, alice)
    assert match.is_bye is True
    assert [c['match_id'] for c in chats(league, bob)] == [other.match_id]
    assert chats(league, alice) == []

    reverse_forfeit(league.session, league.session.exec(select(Forfeit)).one())
    league.session.commit()
    assert {c['match_id'] for c in chats(league, bob)} == {match.match_id, other.match_id}


# --- Emails ---


@pytest.fixture
def outbox(league, monkeypatch):
    """Collects emails as (address, subject, html) instead of sending them."""
    sent = []

    async def fake_send(message):
        sent.append((message.recipients, message.subject, message.body))

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr(scheduler, 'engine', league.session.get_bind())
    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)
    return sent


def age_messages(league, **delta):
    """Pretend every message was sent, and emailed, that much earlier."""
    league.session.expire_all()
    for message in league.session.exec(select(MatchMessage)).all():
        message.created_at -= timedelta(**delta)
        if message.notified_at:
            message.notified_at -= timedelta(**delta)
    league.session.commit()


def notify():
    asyncio.run(scheduler.send_chat_notifications())


def address(email):
    recipient = email[0][0]
    return getattr(recipient, 'email', recipient)


def test_unread_messages_are_emailed_together_once(league, game, outbox):
    match, alice, _ = game
    send(league, match, alice, 'Tuesday?')
    send(league, match, alice, 'Or <b>Thursday</b>?')
    notify()
    assert outbox == []  # too soon

    age_messages(league, minutes=3)
    notify()
    notify()
    assert [address(e) for e in outbox] == ['bob@example.com']
    html = outbox[0][2]
    assert 'Tuesday?' in html
    assert 'Or &lt;b&gt;Thursday&lt;/b&gt;?' in html
    assert f'/messages?match={match.match_id}' in html
    assert 'alice@example.com' not in html


def test_links_in_chat_emails_go_to_the_chat(league, game, outbox):
    match, alice, _ = game
    send(league, match, alice, 'Here? https://evil.example/a <b> or evil.com')
    age_messages(league, minutes=3)
    notify()
    html = outbox[0][-1]
    assert 'evil' not in html
    assert html.count(f'/messages?match={match.match_id}">link (open the chat to see it)</a>') == 2
    assert 'Here? <a' in html
    assert '&lt;b&gt; or <a' in html


def test_email_apps_cannot_link_what_the_chat_does_not(league, game, outbox):
    match, alice, _ = game
    send(league, match, alice, 'Pay at evil.io <now>')
    age_messages(league, minutes=3)
    notify()
    html = outbox[0][-1]
    assert 'evil.io' not in html
    assert 'Pay at evil.\u200cio &lt;now&gt;' in html


def test_a_name_saved_before_is_not_a_link_in_chat_emails(league, game, outbox):
    match, alice, bob = game
    for player in (alice, bob):
        player.last_name = 'evil.io'
        league.session.add(player)
    league.session.commit()
    send(league, match, alice, 'Hi')
    age_messages(league, minutes=3)
    notify()
    html = outbox[0][-1]
    assert 'evil.io' not in html
    assert 'evil.\u200cio sent you a message' in html


def test_removed_players_are_not_emailed(league, game, outbox):
    match, alice, bob = game
    send(league, match, alice)
    send(league, match, bob)
    alice.deleted = True
    league.session.add(alice)
    league.session.commit()

    age_messages(league, minutes=3)
    notify()
    assert [address(e) for e in outbox] == ['bob@example.com']


def test_chats_of_matches_that_became_byes_are_not_emailed(league, game, outbox):
    match, alice, bob = game
    cara = league.player('Cara')
    send(league, match, alice)
    send(league, match, bob)
    send(league, league.match(bob, cara), bob)
    forfeit(league, alice)

    age_messages(league, minutes=3)
    notify()
    assert [address(e) for e in outbox] == ['cara@example.com']


def test_later_messages_wait_for_the_next_email(league, game, outbox):
    match, alice, _ = game
    send(league, match, alice)
    age_messages(league, minutes=3)
    notify()
    send(league, match, alice, 'Still there?')
    age_messages(league, minutes=3)
    notify()
    assert len(outbox) == 1

    age_messages(league, minutes=15)
    notify()
    assert len(outbox) == 2
    assert 'Still there?' in outbox[1][2]


def test_no_email_for_read_messages_or_players_who_opted_out(league, game, outbox):
    match, alice, bob = game
    message_id = send(league, match, alice).json()['message_id']
    league.call('PUT', f'/match-messages/{match.match_id}/read/?up_to={message_id}', bob)

    settings = {
        'first_name': 'Alice',
        'last_name': 'Test',
        'phone': '1',
        'email_notifications': False,
    }
    league.call('PUT', f'/players/{alice.player_id}/', alice, settings)
    send(league, match, bob)

    age_messages(league, minutes=3)
    notify()
    assert outbox == []


@pytest.mark.parametrize('name,value', [('DEMO_MODE', 'true'), ('CSOPL_SMTP_PASSWORD', '')])
def test_no_player_emails_from_the_demo_or_without_a_mail_password(
    league, game, outbox, monkeypatch, name, value
):
    match, alice, _ = game
    monkeypatch.setenv(name, value)
    send(league, match, alice)
    age_messages(league, minutes=3)
    notify()
    asyncio.run(scheduler.send_match_reminders())
    assert outbox == []


def test_flexible_match_reminder(league, outbox):
    alice, bob = league.player('Alice', rating=700), league.player('Bob', rating=600)
    match = league.match(alice, bob, is_weekly=True, player1_weight=8, player2_weight=7)
    asyncio.run(scheduler.send_match_reminders())
    emails = {address(e): e[2] for e in outbox}
    assert 'this week' in emails['alice@example.com']
    assert 'today' not in emails['alice@example.com']
    assert '19:00' not in emails['alice@example.com']
    for name, texts in (
        ('alice', ('Bob Test', 'Rating 600', '>8</span>:<span', '>7</span></div>')),
        ('bob', ('Alice Test', 'Rating 700', '>7</span>:<span', '>8</span></div>')),
    ):
        for text in texts:
            assert text in emails[f'{name}@example.com']

    league.session.expire_all()
    assert league.session.get(Match, match.match_id).reminder_sent is True


def test_fixed_day_match_reminder_gives_the_time(league, outbox):
    timed = league._save(LeagueSession(name='Timed', match_time='19:00'))
    league.match(league.player('Alice'), league.player('Bob'), timed)
    league.match(league.player('Cara'), league.player('Dan'), league.free)
    asyncio.run(scheduler.send_match_reminders())
    html = {address(e): e[2] for e in outbox}
    assert 'today' in html['alice@example.com']
    assert ' at 19:00' in html['alice@example.com']
    assert ' at ' not in html['cara@example.com']


def test_announcement_emails_do_not_share_addresses(league, outbox):
    league.player('Alice')
    league.player('Bob')
    data = {'subject': 'Hi', 'body': 'Hello', 'recipient_type': 'league', 'send_email': True}
    league.call('POST', '/messages/', league.admin, data)
    assert [len(recipients) for recipients, _, _ in outbox] == [1, 1]


# --- Privacy ---


def test_players_can_change_their_email_settings(league):
    alice = league.player('Alice', rating=700)
    settings = {
        'first_name': 'Alice',
        'last_name': 'Test',
        'phone': '1',
        'email_notifications': False,
        'match_reminders': False,
    }
    saved = league.call('PUT', f'/players/{alice.player_id}/', alice, settings).json()
    assert saved['email_notifications'] is False
    assert saved['match_reminders'] is False
    assert saved['rating'] == 700

    # Leaving the settings out must not turn them back on.
    del settings['email_notifications']
    saved = league.call('PUT', f'/players/{alice.player_id}/', alice, settings).json()
    assert saved['email_notifications'] is False


def test_contact_info_is_hidden_from_other_players(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    for url in ('/players/', f'/divisions/{league.division.division_id}/players/'):
        seen = {
            p['first_name']: (p['phone'], p['email']) for p in league.call('GET', url, alice).json()
        }
        assert seen == {'Alice': ('555-0000', 'alice@example.com'), 'Bob': ('', '')}
    assert league.call('GET', f'/players/{bob.player_id}/', alice).json()['email'] == ''
    assert (
        league.call('GET', f'/players/{bob.player_id}/', league.admin).json()['phone'] == '555-0000'
    )
    league.session.expire_all()
    assert bob.email == 'bob@example.com'


def test_direct_messages_are_only_for_their_recipients(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    message = league._save(
        Message(
            subject='Private', body='Hi', sender_id=league.admin.user_id, recipient_type='player'
        )
    )
    league._save(MessageRecipient(message_id=message.message_id, player_id=alice.player_id))
    url = f'/messages/{message.message_id}/'
    assert league.call('GET', url, alice).status_code == 200
    assert league.call('GET', url, league.admin).status_code == 200
    assert league.call('GET', url, bob).status_code == 404
    # Marking it read used to add the reader as a recipient.
    assert league.call('PUT', f'{url}read/', bob).status_code == 404
    assert league.call('GET', '/messages/', bob).json() == []
