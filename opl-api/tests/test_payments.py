"""In sessions with dues, a match counts only once both players have paid."""

from datetime import timedelta

import pytest

from tests.conftest import games


@pytest.fixture
def setup(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    return league, alice, bob, league.match(alice, bob, league.paid)


def agree_on_score(league, match, alice, bob):
    result = games(*[(alice, bob, 1)] * 3)
    league.submit(match, alice, result)
    league.submit(match, bob, result)


def test_match_completes_when_both_payments_are_confirmed(setup):
    league, alice, bob, match = setup
    agree_on_score(league, match, alice, bob)
    assert match.score_status == 'confirmed'
    assert match.completed is False

    assert league.pay(match, alice).json()['status'] == 'player_pending'
    league.pay(match, bob)
    assert match.completed is False

    league.confirm_payment(match, alice)
    assert match.completed is False
    assert (alice.rating, bob.rating) == (600, 600)

    league.confirm_payment(match, bob)
    assert match.completed is True
    assert match.winner_id == alice.player_id
    assert (alice.games_played, bob.games_played) == (3, 3)
    assert alice.rating > 600 > bob.rating


def test_completion_updates_upcoming_matches(setup):
    league, alice, bob, match = setup
    cara = league.player('Cara')
    next_week = match.scheduled_date + timedelta(weeks=1)
    upcoming = league.match(cara, alice, league.paid, scheduled_date=next_week)
    agree_on_score(league, match, alice, bob)
    for player in (alice, bob):
        league.pay(match, player)
        league.confirm_payment(match, player)
    assert upcoming.player2_rating == alice.rating


def test_payment_cannot_be_confirmed_twice(setup):
    league, alice, bob, match = setup
    agree_on_score(league, match, alice, bob)
    league.pay(match, alice)
    assert league.confirm_payment(match, alice).status_code == 200
    assert league.confirm_payment(match, alice).status_code == 400
    assert league.pay(match, alice).status_code == 400


def test_confirming_needs_a_reported_payment(setup):
    league, alice, _, match = setup
    assert league.confirm_payment(match, alice).status_code == 404


def test_reporting_again_replaces_the_first_report(setup):
    league, alice, bob, match = setup
    agree_on_score(league, match, alice, bob)
    first = league.pay(match, alice).json()
    url = f'/payments/{match.match_id}/'
    second = league.call('POST', url, alice, {'payment_method': 'zelle'}).json()
    assert second['payment_id'] == first['payment_id']
    assert second['payment_method'] == 'zelle'


def test_who_can_report_a_payment(setup):
    league, alice, bob, match = setup
    assert league.pay(match, league.player('Cara')).status_code == 403
    assert league.pay(league.match(alice, None, league.paid), alice).status_code == 400
    assert league.pay(league.match(alice, bob, league.free), alice).status_code == 400


def test_dues_cannot_be_paid_before_the_score_is_agreed(setup):
    league, alice, bob, match = setup

    def refused():
        response = league.pay(match, alice)
        return response.status_code == 400 and 'agree on the score' in response.json()['detail']

    assert refused()
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    assert refused()
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    assert refused()
    league.submit(match, bob, games(*[(alice, bob, 1)] * 3))
    assert league.pay(match, alice).status_code == 200


def test_payment_amount_is_the_sessions_dues(setup):
    league, alice, bob, match = setup
    agree_on_score(league, match, alice, bob)
    league.paid.dues = 25
    league.session.add(league.paid)
    league.session.commit()
    assert league.pay(match, alice).json()['amount'] == 25


def test_payment_methods_come_from_the_environment(league, monkeypatch):
    monkeypatch.setenv('CASHAPP_HANDLE', ' $OnePocket ')
    monkeypatch.setenv('VENMO_HANDLE', '@OnePocket')
    monkeypatch.setenv('ZELLE_INFO', '')
    response = league.call('GET', '/payments/methods/', league.player('Alice'))
    assert response.json() == {'cashapp': 'OnePocket', 'venmo': 'OnePocket', 'zelle': None}


def test_payment_methods_are_hidden_from_the_public(league, monkeypatch):
    monkeypatch.setenv('VENMO_HANDLE', 'OnePocket')
    response = league.call('GET', '/payments/methods/', None)
    assert response.status_code == 401
    assert 'OnePocket' not in response.text


def test_a_match_with_an_agreed_score_or_dues_cannot_be_deleted(setup):
    league, alice, bob, match = setup

    def refusal():
        response = league.call('DELETE', f'/matches/{match.match_id}/', league.admin)
        assert (response.status_code, match.deleted) == (400, False)
        return response.json()['detail']

    agree_on_score(league, match, alice, bob)
    assert 'agreed on a score' in refusal()
    league.pay(match, alice)
    # Dues could be paid before the score was agreed once, so they count on their own too
    match.score_status = None
    league.session.add(match)
    league.session.commit()
    assert 'Dues have been paid' in refusal()


def test_pending_payments_are_listed_until_confirmed(setup):
    league, alice, bob, match = setup
    agree_on_score(league, match, alice, bob)
    deleted = league.match(alice, bob, league.paid)
    agree_on_score(league, deleted, alice, bob)
    league.pay(deleted, alice)
    deleted.deleted = True
    league.session.add(deleted)
    league.session.commit()

    def pending():
        rows = league.call('GET', '/payments/pending/', league.admin).json()
        return [(r['match_id'], r['player_id'], r['opponent_id'], r['amount']) for r in rows]

    assert pending() == []
    league.pay(match, bob)
    league.pay(match, alice)
    assert pending() == [
        (match.match_id, bob.player_id, alice.player_id, 10),
        (match.match_id, alice.player_id, bob.player_id, 10),
    ]
    league.confirm_payment(match, bob)
    assert [row[1] for row in pending()] == [alice.player_id]
