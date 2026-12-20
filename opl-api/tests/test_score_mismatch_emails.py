"""Players are emailed the first time their scores for a match don't match."""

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
    assert 'turn off email notifications' in emails['bob@example.com']

    # Resubmitting a score that still doesn't match sends nothing more.
    league.submit(match, bob, games(*[(alice, bob, 4)] * 3))
    assert match.score_status == 'needs_review'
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
