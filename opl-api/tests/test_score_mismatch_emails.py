"""Players are emailed when their scores for a match don't match, but not for every change."""

from datetime import datetime, timedelta

import pytest

from tests.conftest import games


@pytest.fixture
def outbox(monkeypatch):
    """Collects emails as {address: html} per send instead of sending them."""
    sent = []

    async def fake_send(message):
        recipient = message.recipients[0]
        sent.append((getattr(recipient, 'email', recipient), message.body))

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)
    return sent


@pytest.fixture
def setup(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    return league, alice, bob, league.match(alice, bob)


def submit_different_scores(league, match, alice, bob):
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    return league.submit(match, bob, games(*[(bob, alice, 1)] * 3))


def test_both_players_are_emailed_once(setup, outbox):
    league, alice, bob, match = setup
    submit_different_scores(league, match, alice, bob)
    emails = dict(outbox)
    assert len(outbox) == 2
    assert 'against Bob Test' in emails['alice@example.com']
    assert 'against Alice Test' in emails['bob@example.com']
    assert f'/score/{match.match_id}"' in emails['bob@example.com']

    # A change that leaves it to the admin sends nothing more.
    league.submit(match, bob, games(*[(bob, alice, 4)] * 3))
    assert match.score_status == 'needs_review'
    assert len(outbox) == 2


@pytest.mark.parametrize(
    ('waited', 'left'),
    [
        (timedelta(minutes=5), 'about 23 hours left'),
        (timedelta(hours=22, minutes=30), 'about 1 hour left'),
        (timedelta(hours=23, minutes=50), 'less than an hour left'),
        (timedelta(hours=24, minutes=30), 'less than an hour left'),
    ],
)
def test_the_opponent_is_emailed_again_when_a_change_would_void_it(setup, outbox, waited, left):
    league, alice, bob, match = setup

    def score(winner, first_balls=1):
        """3-2 to the winner, who won game 5."""
        loser = bob if winner is alice else alice
        start = [(alice, bob, first_balls), (bob, alice, 1), (alice, bob, 1), (bob, alice, 1)]
        return games(*start, (winner, loser, 1))

    # They differ on game 1's balls and on who won game 5, so the admin would decide
    league.submit(match, alice, score(alice))
    league.submit(match, bob, score(bob, first_balls=2))
    outbox.clear()
    match.mismatched_at = datetime.utcnow() - waited
    league.session.add(match)
    league.session.commit()

    # Now they only differ on game 5
    league.submit(match, bob, score(bob))
    [(address, html)] = outbox
    assert address == 'alice@example.com'
    assert 'Bob Test changed their score' in html
    assert left in html
    assert 'the match is voided and you both get a strike' in html

    # Changing it back and forth doesn't send a pile of emails
    for _ in range(3):
        league.submit(match, bob, score(bob, first_balls=2))
        league.submit(match, bob, score(bob))
    assert len(outbox) == 1

    match.mismatch_emailed_at -= timedelta(hours=4)
    league.session.add(match)
    league.session.commit()
    league.submit(match, bob, score(bob, first_balls=2))
    league.submit(match, bob, score(bob))
    assert len(outbox) == 2


def test_no_email_for_matching_or_first_scores(setup, outbox):
    league, alice, bob, match = setup
    result = games(*[(alice, bob, 1)] * 3)
    league.submit(match, alice, result)
    league.submit(match, bob, result)
    assert match.score_status == 'confirmed'
    assert outbox == []


def test_players_who_turned_emails_off_are_skipped(setup, outbox):
    league, alice, bob, match = setup
    alice.email_notifications = False
    league.session.add(alice)
    league.session.commit()
    submit_different_scores(league, match, alice, bob)
    assert [address for address, _ in outbox] == ['bob@example.com']


def test_a_failed_email_does_not_affect_the_score_or_the_other_email(setup, monkeypatch):
    league, alice, bob, match = setup
    tried = []

    async def fail(message):
        tried.append(message)
        raise RuntimeError('mail server down')

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr('services.email_service.fm.send_message', fail)
    assert submit_different_scores(league, match, alice, bob).status_code == 200
    assert match.score_status == 'needs_review'
    assert len(tried) == 2


@pytest.mark.parametrize('name,value', [('DEMO_MODE', 'true'), ('CSOPL_SMTP_PASSWORD', '')])
def test_nothing_is_sent_from_the_demo_or_without_a_mail_password(
    setup, outbox, monkeypatch, name, value
):
    league, alice, bob, match = setup
    monkeypatch.setenv(name, value)
    submit_different_scores(league, match, alice, bob)
    assert outbox == []
