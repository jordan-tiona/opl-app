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
    league.match(alice, bob, league.paid)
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


def leave_division(league, player):
    links = select(DivisionPlayer).where(DivisionPlayer.player_id == player.player_id)
    for link in league.session.exec(links):
        league.session.delete(link)
    league.session.commit()


def join_division(league, player):
    link = DivisionPlayer(division_id=league.division.division_id, player_id=player.player_id)
    league._save(link)


@pytest.fixture
def signed_up(league):
    """Players who signed up before the first session or division was made."""
    league.free.deleted = league.paid.deleted = True
    league._save(league.free)
    league._save(league.paid)
    players = [league.player(name) for name in ('Alice', 'Bob')]
    for player in players:
        leave_division(league, player)
    return league, *players


def report_early(league, who, method='venmo'):
    return league.call('POST', '/buy-ins/', who, {'payment_method': method})


def confirm_early(league, player, who=None):
    url = f'/buy-ins/players/{player.player_id}/confirm/'
    return league.call('PATCH', url, who or league.admin)


def statuses(league, league_session=None):
    query = f'?session_id={league_session.session_id}' if league_session else ''
    listed = league.call('GET', f'/buy-ins/{query}', league.admin).json()
    return {b['player_name']: b['status'] for b in listed}


def test_players_can_pay_before_there_is_a_session_or_division(signed_up):
    league, alice, bob = signed_up
    shown = mine(league, alice)
    assert (shown['session_id'], shown['session_name']) == (None, None)
    assert (shown['amount'], shown['status']) == (20, 'unpaid')

    assert report_early(league, alice).status_code == 200
    assert report_early(league, alice, 'zelle').status_code == 200
    assert mine(league, alice)['status'] == 'player_pending'
    [pending] = league.call('GET', '/buy-ins/pending/', league.admin).json()
    assert (pending['player_name'], pending['payment_method']) == ('Alice Test', 'zelle')
    assert (pending['session_id'], pending['session_name']) == (None, None)
    assert statuses(league) == {'Alice Test': 'player_pending', 'Bob Test': 'unpaid'}

    assert confirm_early(league, alice, who=alice).status_code == 403
    assert confirm_early(league, alice).json()['status'] == 'confirmed'
    assert confirm_early(league, alice).status_code == 400
    assert report_early(league, alice).status_code == 400
    assert mine(league, alice)['status'] == 'confirmed'
    # In cash, without a report
    assert confirm_early(league, bob).json()['amount'] == 20
    assert statuses(league) == {'Alice Test': 'confirmed', 'Bob Test': 'confirmed'}
    assert league.call('GET', '/buy-ins/pending/', league.admin).json() == []


def test_paying_early_counts_for_the_first_session_they_play_in(signed_up):
    league, alice, bob = signed_up
    confirm_early(league, alice)
    report_early(league, bob)
    # Once they're in a division, and it's in a session, they're on that session's list instead
    join_division(league, alice)
    join_division(league, bob)
    assert statuses(league) == {'Alice Test': 'confirmed', 'Bob Test': 'player_pending'}
    first = next_session(league)
    assert statuses(league) == {}
    assert statuses(league, first) == {'Alice Test': 'confirmed', 'Bob Test': 'player_pending'}
    assert mine(league, alice)['session_name'] == 'Next'
    assert mine(league, alice)['status'] == 'confirmed'
    assert mine(league, bob)['status'] == 'player_pending'
    shown = preview(league, session_id=first.session_id).json()
    assert [(p['name'], p['status']) for p in shown['unpaid']] == [('Bob Test', 'player_pending')]

    body = {'session_id': first.session_id, 'start_date': league_now().isoformat(), 'weeks': 1}
    scheduled = league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    assert scheduled.status_code == 200
    buy_ins = league.session.exec(select(BuyIn)).all()
    assert {b.session_id for b in buy_ins} == {first.session_id}
    assert mine(league, alice) is None

    # From a page opened before any of that
    assert confirm_early(league, bob).status_code == 200
    assert len(league.session.exec(select(BuyIn)).all()) == 2
    [match] = league.session.exec(select(Match).where(Match.session_id == first.session_id))
    agree(league, match, alice, bob)
    assert paid_with(league, match, alice) == paid_with(league, match, bob) == 'buy_in'


def test_paying_from_a_page_opened_before_the_session_was_made(signed_up):
    league, alice, _ = signed_up
    join_division(league, alice)
    first = next_session(league)
    assert report_early(league, alice).json()['session_id'] == first.session_id
    assert report_early(league, alice, 'zelle').status_code == 200
    assert len(league.session.exec(select(BuyIn)).all()) == 1


def test_quitting_the_first_session_uses_up_an_early_buy_in(signed_up):
    league, alice, bob = signed_up
    confirm_early(league, alice)
    join_division(league, alice)
    join_division(league, bob)
    first = next_session(league)
    body = {'session_id': first.session_id, 'start_date': league_now().isoformat(), 'weeks': 2}
    league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    forfeit_session(league.session, alice, first.session_id, None, Outbox())
    league.session.commit()
    other = league._save(LeagueSession(name='Other', dues=10))
    match = league.match(alice, bob, other)
    agree(league, match, alice, bob)
    assert paid_with(league, match, alice) is None


def test_an_early_buy_in_waits_through_a_session_without_dues(signed_up):
    league, alice, bob = signed_up
    confirm_early(league, alice)
    join_division(league, alice)
    join_division(league, bob)
    casual = next_session(league, dues=0)
    body = {'session_id': casual.session_id, 'start_date': league_now().isoformat(), 'weeks': 1}
    scheduled = league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    assert scheduled.status_code == 200
    [buy_in] = league.session.exec(select(BuyIn)).all()
    assert buy_in.session_id is None


@pytest.mark.parametrize('status', ['confirmed', 'player_pending'])
def test_deleting_a_session_nobody_played_in_keeps_the_buy_ins(signed_up, status):
    league, alice, _ = signed_up
    join_division(league, alice)
    first = next_session(league)
    report(league, alice, first)
    if status == 'confirmed':
        confirm(league, alice, first)
    league.call('DELETE', f'/sessions/{first.session_id}/', league.admin)
    assert mine(league, alice)['status'] == status
    assert statuses(league)['Alice Test'] == status
    pending = league.call('GET', '/buy-ins/pending/', league.admin).json()
    assert [b['session_id'] for b in pending] == ([None] if status == 'player_pending' else [])
    assert confirm_early(league, alice).status_code == (200 if status == 'player_pending' else 400)
    assert len(league.session.exec(select(BuyIn)).all()) == 1


def test_a_player_without_a_division_can_pay_while_a_session_is_on(pair):
    league, alice, bob = pair
    league.match(alice, bob, league.paid)
    cara = league.player('Cara')
    leave_division(league, cara)
    assert mine(league, cara)['session_id'] is None
    assert statuses(league) == {'Cara Test': 'unpaid'}
    assert 'Cara Test' not in statuses(league, league.paid)


def test_nobody_already_playing_can_pay_without_a_session(pair):
    league, alice, bob = pair
    confirm(league, alice)
    league.match(alice, bob, league.paid)
    leave_division(league, bob)
    assert statuses(league) == {}
    for player in (alice, bob):
        assert mine(league, player) is None
        assert report_early(league, player).status_code == 400
        assert confirm_early(league, player).status_code == 400


def test_it_is_not_asked_for_with_less_than_two_matches_left(pair):
    league, alice, bob = pair
    league.match(alice, bob, league.paid, scheduled_date=in_weeks(1))
    assert mine(league, alice) is None
    assert report(league, alice).status_code == 400
    league.match(bob, alice, league.paid, scheduled_date=in_weeks(2))
    assert mine(league, alice)['status'] == 'unpaid'


def next_session(league, dues=10):
    following = league._save(LeagueSession(name='Next', dues=dues))
    league._save(
        SessionDivision(session_id=following.session_id, division_id=league.division.division_id)
    )
    return following


def test_a_player_joining_between_sessions_pays_for_the_next_one(pair):
    league, alice, bob = pair
    # A session that's nearly over, with one match left for the others
    match = league.match(alice, bob, league.paid)
    cara = league.player('Cara')
    # They'd have to pay before they could be put in it
    assert mine(league, cara)['session_id'] == league.paid.session_id
    following = next_session(league)
    assert mine(league, cara)['session_id'] == following.session_id
    assert mine(league, alice)['session_id'] == following.session_id
    assert report(league, cara).status_code == 400
    assert report(league, cara, following).status_code == 200

    # Left out of that one too, they can still pay to get in
    dan = league.player('Dan')
    league.match(alice, bob, following)
    assert mine(league, dan)['session_id'] == following.session_id
    assert match.session_id == league.paid.session_id


def test_the_list_to_confirm_has_only_ones_that_can_be(pair):
    league, alice, bob = pair
    pending = lambda: [  # noqa: E731
        b['player_name'] for b in league.call('GET', '/buy-ins/pending/', league.admin).json()
    ]
    report(league, alice)
    report(league, bob)
    assert len(pending()) == 2
    alice.deleted = True
    league._save(alice)
    assert pending() == ['Bob Test']

    following = next_session(league)
    league._save(BuyIn(session_id=following.session_id, player_id=bob.player_id, amount=20))
    assert pending() == ['Bob Test', 'Bob Test']
    confirm(league, bob)
    assert pending() == []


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


def test_a_player_added_after_the_schedule_still_sees_they_paid(pair):
    league, alice, bob = pair
    league.match(alice, bob, league.paid)
    cara = league.player('Cara')
    confirm(league, cara)
    assert mine(league, cara)['status'] == 'confirmed'
    league.match(cara, bob, league.paid, scheduled_date=in_weeks(1))
    assert mine(league, cara) is None


def test_a_report_for_a_later_session_goes_once_an_earlier_one_is_confirmed(pair):
    league, alice, bob = pair
    report(league, alice)
    for week in range(3):
        league.match(alice, bob, league.paid, scheduled_date=in_weeks(week))
    following = next_session(league)
    league._save(BuyIn(session_id=following.session_id, player_id=alice.player_id, amount=20))
    confirm(league, alice)
    assert mine(league, alice) is None
    assert 'Alice Test' not in statuses(league, following)
    league.paid.active = False
    league._save(league.paid)
    assert mine(league, alice) is None


@pytest.mark.parametrize('dues', ['paid', 'free'])
def test_players_who_have_not_bought_in_can_after_their_session_ends(pair, dues):
    league, alice, bob = pair
    played = getattr(league, dues)
    if dues == 'paid':
        confirm(league, bob)
    league.match(alice, bob, played)
    for player in (alice, bob):
        leave_division(league, player)
    assert statuses(league) == {}
    assert mine(league, alice) is None

    played.active = False
    league._save(played)
    expected = {'Alice Test': 'unpaid'} | ({'Bob Test': 'unpaid'} if dues == 'free' else {})
    assert statuses(league) == expected
    assert (mine(league, bob) is None) == (dues == 'paid')
    assert report_early(league, alice).status_code == 200
    assert confirm_early(league, alice).status_code == 200
    assert statuses(league)['Alice Test'] == 'confirmed'


def update_dues(league, league_session, dues):
    body = {
        'name': league_session.name,
        'match_time': None,
        'dues': dues,
        'active': True,
        'update_existing_matches': False,
    }
    return league.call('PUT', f'/sessions/{league_session.session_id}/', league.admin, body)


def test_adding_dues_to_a_session_ties_the_buy_ins_to_it(signed_up):
    league, alice, bob = signed_up
    confirm_early(league, alice)
    confirm_early(league, bob)
    casual = next_session(league, dues=0)
    league.match(alice, bob, casual)
    # Quitting while there are no dues doesn't use it up
    forfeit_session(league.session, bob, casual.session_id, None, Outbox())
    league.session.commit()
    league.match(alice, None, casual)
    assert update_dues(league, casual, 10).status_code == 200
    tied = {b.player_id: b.session_id for b in league.session.exec(select(BuyIn))}
    assert tied == {alice.player_id: casual.session_id, bob.player_id: None}


# --- Waiving it ---


def waive(league, player, league_session=None, who=None, method='PATCH'):
    where = league_session.session_id if league_session else 'players'
    url = f'/buy-ins/{where}/{player.player_id}/waive/'
    return league.call(method, url, who or league.admin)


def test_a_waived_player_joins_without_paying_and_pays_for_every_match(signed_up):
    league, alice, bob = signed_up
    assert waive(league, alice, who=alice).status_code == 403
    assert waive(league, alice, who=alice, method='DELETE').status_code == 403
    assert waive(league, alice).json()['amount'] == 0
    assert waive(league, alice).status_code == 400
    assert mine(league, alice)['status'] == 'waived'
    assert report_early(league, alice).status_code == 400
    assert confirm_early(league, alice).status_code == 400
    assert statuses(league) == {'Alice Test': 'waived', 'Bob Test': 'unpaid'}

    join_division(league, alice)
    join_division(league, bob)
    first = next_session(league)
    assert mine(league, alice)['status'] == 'waived'
    assert statuses(league, first) == {'Alice Test': 'waived', 'Bob Test': 'unpaid'}
    shown = preview(league, session_id=first.session_id).json()
    assert [p['name'] for p in shown['unpaid']] == ['Bob Test']

    body = {'session_id': first.session_id, 'start_date': league_now().isoformat(), 'weeks': 1}
    league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    assert mine(league, alice) is None
    [match] = league.session.exec(select(Match).where(Match.session_id == first.session_id))
    agree(league, match, alice, bob)
    assert paid_with(league, match, alice) is None
    assert match.completed is False
    assert league.pay(match, alice).status_code == 200

    # Not asked for the next session either, like everyone who joined with an earlier one
    first.active = False
    league._save(first)
    following = next_session(league)
    assert mine(league, alice) is None
    assert statuses(league, following) == {'Bob Test': 'unpaid'}


def test_waiving_can_be_undone(pair):
    league, alice, _ = pair
    assert waive(league, alice, league.paid, method='DELETE').status_code == 400
    assert waive(league, alice, league.paid).status_code == 200
    assert statuses(league, league.paid)['Alice Test'] == 'waived'
    assert waive(league, alice, league.paid, method='DELETE').status_code == 200
    assert mine(league, alice)['status'] == 'unpaid'
    assert mine(league, alice)['amount'] == 20
    assert confirm(league, alice).status_code == 200
    # A payment can't be
    assert waive(league, alice, league.paid, method='DELETE').status_code == 400


def test_waiving_from_a_page_opened_before_the_session_was_made(signed_up):
    league, alice, _ = signed_up
    join_division(league, alice)
    first = next_session(league)
    assert waive(league, alice).json()['session_id'] == first.session_id
    assert waive(league, alice, method='DELETE').status_code == 200
    assert statuses(league, first) == {'Alice Test': 'unpaid'}


def test_money_already_sent_is_not_waived(pair):
    league, alice, bob = pair
    report(league, alice)
    confirm(league, bob)
    for player in pair[1:]:
        assert waive(league, player, league.paid).status_code == 400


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
    league.match(alice, bob, league.paid)
    other = league._save(LeagueSession(name='Other', dues=10))
    match = league.match(alice, bob, other)
    agree(league, match, alice, bob)
    assert paid_with(league, match, alice) is None


@pytest.mark.parametrize('is_deleted', [True, False])
def test_it_moves_to_the_first_session_they_play_in(pair, is_deleted):
    league, alice, bob = pair
    confirm(league, alice)
    if is_deleted:
        league.match(alice, bob, league.paid)
        league.paid.deleted = True
        league._save(league.paid)
    other = league._save(LeagueSession(name='Other', dues=10))
    matches = [league.match(alice, bob, other) for _ in range(3)]
    for match in matches:
        agree(league, match, alice, bob)
    assert [paid_with(league, m, alice) for m in matches] == [None, 'buy_in', 'buy_in']
    [buy_in] = league.session.exec(select(BuyIn)).all()
    assert buy_in.session_id == other.session_id


@pytest.mark.parametrize('how', ['forfeited', 'missed'])
def test_it_does_not_move_from_a_session_they_were_in(pair, how):
    league, alice, bob = pair
    confirm(league, alice)
    match = league.match(alice, bob, league.paid)
    if how == 'forfeited':
        forfeit_session(league.session, alice, league.paid.session_id, None, Outbox())
        league.session.commit()
    else:
        body = {'outcome': 'no_show', 'absent_player_id': alice.player_id}
        settled = league.call('POST', f'/no-shows/{match.match_id}/settle/', league.admin, body)
        assert settled.status_code == 200
    other = league._save(LeagueSession(name='Other', dues=10))
    later = league.match(alice, bob, other)
    agree(league, later, alice, bob)
    assert paid_with(league, later, alice) is None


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


def test_a_player_who_pays_after_being_left_out_is_scheduled(league):
    alice, bob, cara = (league.player(n) for n in ('Alice', 'Bob', 'Cara'))
    confirm(league, alice)
    confirm(league, cara)

    def scheduled():
        shown = preview(league, excluded_player_ids=[bob.player_id]).json()
        return {m[p] for m in shown['matches'] for p in ('player1_id', 'player2_id')} - {None}

    assert scheduled() == {alice.player_id, cara.player_id}
    confirm(league, bob)
    assert scheduled() == {alice.player_id, bob.player_id, cara.player_id}


def test_a_session_without_dues_lists_nobody(league):
    for name in ('Alice', 'Bob'):
        league.player(name)
    assert preview(league, session_id=league.free.session_id).json()['unpaid'] == []
