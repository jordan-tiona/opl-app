"""New players pay for two matches up front, which covers the last two they'd owe dues for."""

from datetime import date, timedelta
from urllib.parse import urlencode

import pytest
from sqlmodel import select

from models import BuyIn, DivisionPlayer, Match, Payment, SessionDivision
from models import Session as LeagueSession
from routers import buy_in as buy_in_router
from services.conduct import Outbox, forfeit_session
from services.scoring import league_now
from tests.conftest import games


@pytest.fixture
def pair(league):
    return league, league.player('Alice'), league.player('Bob')


def mine(league, who):
    return league.call('GET', '/buy-ins/mine/', who).json()


def report(league, who, league_session=None, method='venmo'):
    session_id = (league_session or league.paid).session_id
    return league.call('POST', f'/buy-ins/{session_id}/', who, {'payment_method': method})


def confirm(league, player, league_session=None, who=None):
    session_id = (league_session or league.paid).session_id
    url = f'/buy-ins/{session_id}/{player.player_id}/confirm/'
    return league.call('PATCH', url, who or league.admin)


def in_weeks(weeks):
    return league_now() + timedelta(weeks=weeks)


def agree(league, match, winner, loser):
    """Both send the same score, in the week of the match."""
    result = games(*[(winner, loser, 1)] * 3)
    assert league.submit(match, winner, result).status_code == 200
    assert league.submit(match, loser, result).status_code == 200


def paid_with(league, match, player):
    payment = league.session.exec(
        select(Payment).where(
            Payment.match_id == match.match_id, Payment.player_id == player.player_id
        )
    ).first()
    return payment and payment.payment_method


# --- Paying ---


def test_a_new_player_reports_it_and_the_admin_confirms(pair):
    league, alice, _ = pair
    shown = mine(league, alice)
    assert (shown['session_id'], shown['amount'], shown['status']) == (
        league.paid.session_id,
        20,
        'unpaid',
    )

    assert report(league, alice).status_code == 200
    assert mine(league, alice)['status'] == 'player_pending'
    [pending] = league.call('GET', '/buy-ins/pending/', league.admin).json()
    assert (pending['player_name'], pending['amount'], pending['session_name']) == (
        'Alice Test',
        20,
        'With dues',
    )

    assert confirm(league, alice).json()['status'] == 'confirmed'
    assert league.call('GET', '/buy-ins/pending/', league.admin).json() == []
    # Still shown, so they can see it arrived, until there are matches to show instead
    assert mine(league, alice)['status'] == 'confirmed'
    league.match(alice, league.player('Cara'), league.paid)
    assert mine(league, alice) is None


def test_the_admin_can_confirm_cash_without_a_report(pair):
    league, alice, _ = pair
    buy_in = confirm(league, alice).json()
    assert (buy_in['status'], buy_in['payment_method'], buy_in['amount']) == ('confirmed', None, 20)
    assert confirm(league, alice).status_code == 400
    assert report(league, alice).status_code == 400


def test_reporting_again_changes_the_method(pair):
    league, alice, _ = pair
    report(league, alice)
    report(league, alice, method='zelle')
    [buy_in] = league.session.exec(select(BuyIn)).all()
    assert buy_in.payment_method == 'zelle'
    assert report(league, alice, method='check').status_code == 422


def test_only_admins_confirm_or_see_the_lists(pair):
    league, alice, _ = pair
    report(league, alice)
    assert confirm(league, alice, who=alice).status_code == 403
    for path in ('pending/', f'?session_id={league.paid.session_id}'):
        assert league.call('GET', f'/buy-ins/{path}', alice).status_code == 403
        assert league.call('GET', f'/buy-ins/{path}', None).status_code == 401


def test_a_session_without_dues_has_no_buy_in(pair):
    league, alice, _ = pair
    assert report(league, alice, league.free).status_code == 400
    assert confirm(league, alice, league.free).status_code == 400


def test_players_who_joined_before_are_not_asked_again(pair):
    league, alice, bob = pair
    confirm(league, alice)
    league.paid.active = False
    following = league._save(LeagueSession(name='Next', dues=10))
    league._save(
        SessionDivision(
            session_id=following.session_id, division_id=league.division.division_id
        )
    )
    assert mine(league, alice) is None
    assert report(league, alice, following).status_code == 400
    assert confirm(league, alice, following).status_code == 400
    assert mine(league, bob)['session_id'] == following.session_id
    listed = league.call('GET', f'/buy-ins/?session_id={following.session_id}', league.admin)
    assert [b['player_name'] for b in listed.json()] == ['Bob Test']


def test_someone_without_a_division_can_pay_before_the_schedule_is_made(pair):
    league, alice, bob = pair
    cara = league.player('Cara')
    link = league.session.exec(
        select(DivisionPlayer).where(DivisionPlayer.player_id == cara.player_id)
    ).one()
    league.session.delete(link)
    league.session.commit()
    assert mine(league, cara)['session_id'] == league.paid.session_id
    report(league, cara)
    listed = league.call('GET', f'/buy-ins/?session_id={league.paid.session_id}', league.admin)
    assert {b['player_name']: b['status'] for b in listed.json()} == {
        'Alice Test': 'unpaid',
        'Bob Test': 'unpaid',
        'Cara Test': 'player_pending',
    }

    league.match(alice, bob, league.paid)
    dan = league.player('Dan')
    league.session.delete(
        league.session.exec(
            select(DivisionPlayer).where(DivisionPlayer.player_id == dan.player_id)
        ).one()
    )
    league.session.commit()
    assert mine(league, dan) is None


def test_it_is_not_asked_for_with_less_than_two_matches_left(pair):
    league, alice, bob = pair
    league.match(alice, bob, league.paid, scheduled_date=in_weeks(1))
    assert mine(league, alice) is None
    assert report(league, alice).status_code == 400
    league.match(bob, alice, league.paid, scheduled_date=in_weeks(2))
    assert mine(league, alice)['status'] == 'unpaid'


def test_players_who_are_out_are_not_asked(pair):
    league, alice, _ = pair
    forfeit_session(league.session, alice, league.paid.session_id, None, Outbox())
    league.session.commit()
    assert mine(league, alice) is None


@pytest.mark.parametrize(('days', 'shown'), [(1, True), (0, True), (-1, False)])
def test_the_due_date_shows_until_it_is_past(pair, monkeypatch, days, shown):
    league, alice, _ = pair
    due: date = league_now().date() + timedelta(days=days)
    monkeypatch.setattr(buy_in_router, 'BUY_IN_DUE', due)
    assert mine(league, alice)['due_date'] == (due.isoformat() if shown else None)


# --- What it covers ---


def test_it_covers_the_last_two_matches(pair):
    league, alice, bob = pair
    confirm(league, alice)
    this_week = league.match(alice, bob, league.paid)
    later = [league.match(alice, bob, league.paid, scheduled_date=in_weeks(w)) for w in (1, 2)]

    agree(league, this_week, alice, bob)
    assert paid_with(league, this_week, alice) is None

    # The week comes around
    for match in later:
        match.scheduled_date = this_week.scheduled_date + timedelta(seconds=match.match_id)
        league._save(match)
    for match in later:
        agree(league, match, alice, bob)
        assert paid_with(league, match, alice) == 'buy_in'
        assert paid_with(league, match, bob) is None
        assert match.completed is False
        assert league.pay(match, alice).status_code == 400

    league.pay(later[0], bob)
    league.confirm_payment(later[0], bob)
    assert later[0].completed is True


def test_a_match_completes_when_both_buy_ins_cover_it(pair):
    league, alice, bob = pair
    confirm(league, alice)
    confirm(league, bob)
    match = league.match(alice, bob, league.paid)
    agree(league, match, alice, bob)
    assert match.completed is True
    amounts = league.session.exec(select(Payment.amount)).all()
    assert amounts == [10, 10]


def test_byes_and_matches_that_are_not_played_do_not_use_it(pair):
    league, alice, bob = pair
    confirm(league, alice)
    match = league.match(alice, bob, league.paid)
    league.match(alice, bob, league.paid, scheduled_date=in_weeks(1))
    league.match(alice, None, league.paid, scheduled_date=in_weeks(2))
    league.match(alice, bob, league.paid, scheduled_date=in_weeks(3), incompleted=True)
    league.match(alice, bob, league.paid, scheduled_date=in_weeks(4), deleted=True)
    agree(league, match, alice, bob)
    assert paid_with(league, match, alice) == 'buy_in'


def test_it_only_covers_two(pair):
    league, alice, bob = pair
    confirm(league, alice)
    matches = [league.match(alice, bob, league.paid) for _ in range(2)]
    for match in reversed(matches):
        agree(league, match, alice, bob)
    # Added after the last two were played
    extra = league.match(alice, bob, league.paid)
    agree(league, extra, alice, bob)
    assert [paid_with(league, m, alice) for m in (*matches, extra)] == ['buy_in', 'buy_in', None]


def test_it_covers_only_its_own_session(pair):
    league, alice, bob = pair
    confirm(league, alice)
    other = league._save(LeagueSession(name='Other', dues=10))
    match = league.match(alice, bob, other)
    agree(league, match, alice, bob)
    assert paid_with(league, match, alice) is None


def test_confirming_late_covers_matches_waiting_for_dues(pair):
    league, alice, bob = pair
    match = league.match(alice, bob, league.paid)
    agree(league, match, alice, bob)
    league.pay(match, bob)
    league.confirm_payment(match, bob)
    assert match.completed is False
    confirm(league, alice)
    assert paid_with(league, match, alice) == 'buy_in'
    assert match.completed is True


def test_dues_already_sent_are_left_alone(pair):
    league, alice, bob = pair
    match = league.match(alice, bob, league.paid)
    agree(league, match, alice, bob)
    league.pay(match, alice)
    confirm(league, alice)
    assert paid_with(league, match, alice) == 'venmo'
    assert match.completed is False


# --- Scheduling ---


def preview(league, **settings):
    query = urlencode(
        {'session_id': league.paid.session_id, 'start_date': '2030-01-07T00:00:00', **settings},
        doseq=True,
    )
    return league.call('GET', f'/matches/schedule-round-robin/preview/?{query}', league.admin)


def test_the_preview_lists_who_has_not_paid_and_can_leave_them_out(league):
    alice, bob, cara, dan = (league.player(n) for n in ('Alice', 'Bob', 'Cara', 'Dan'))
    confirm(league, alice)
    confirm(league, bob)
    report(league, cara)
    shown = preview(league).json()
    assert {p['name']: p['status'] for p in shown['unpaid']} == {
        'Cara Test': 'player_pending',
        'Dan Test': 'unpaid',
    }

    left_out = [cara.player_id, dan.player_id]
    without = preview(league, excluded_player_ids=left_out, seed=shown['seed']).json()
    # They stay on the list, so they can be put back
    assert without['unpaid'] == shown['unpaid']
    assert {(m['player1_id'], m['player2_id']) for m in without['matches']} <= {
        (alice.player_id, bob.player_id),
        (bob.player_id, alice.player_id),
    }

    body = {
        'session_id': league.paid.session_id,
        'start_date': '2030-01-07T00:00:00',
        'seed': without['seed'],
        'fingerprint': without['fingerprint'],
    }
    url = '/matches/schedule-round-robin/'
    assert league.call('POST', url, league.admin, body).status_code == 409
    body['excluded_player_ids'] = left_out
    assert league.call('POST', url, league.admin, body).status_code == 200
    scheduled = league.session.exec(select(Match)).all()
    assert {m.player1_id for m in scheduled} | {m.player2_id for m in scheduled} == {
        alice.player_id,
        bob.player_id,
    }


def test_a_session_without_dues_lists_nobody(league):
    for name in ('Alice', 'Bob'):
        league.player(name)
    assert preview(league, session_id=league.free.session_id).json()['unpaid'] == []
