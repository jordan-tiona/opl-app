"""A match one player didn't answer about or show up for: reported, decided and undone."""

from datetime import datetime, timedelta

import pytest
from sqlmodel import select

from models import Message, MessageRecipient, Strike
from services.conduct import Outbox, forfeit_session, give_strike, has_forfeited
from services.scoring import league_now
from tests.conftest import games


@pytest.fixture
def setup(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    return league, alice, bob, league.match(alice, bob)


def report(league, match, who, note=''):
    return league.call('POST', f'/no-shows/{match.match_id}/', who, {'note': note})


def settle(league, match, outcome, absent=None, who=None):
    body = {'outcome': outcome, 'absent_player_id': absent and absent.player_id}
    return league.call('POST', f'/no-shows/{match.match_id}/settle/', who or league.admin, body)


def open_cases(league):
    return league.call('GET', '/no-shows/', league.admin).json()


def strikes_of(league, player):
    return league.session.exec(select(Strike).where(Strike.player_id == player.player_id)).all()


def remove(league, strike):
    response = league.call('DELETE', f'/strikes/{strike.strike_id}/', league.admin)
    assert response.status_code == 200


def give(league, player, count):
    for i in range(count):
        give_strike(league.session, player.player_id, f'Test {i}', Outbox())
    league.session.commit()


def subjects(league, player):
    return league.session.exec(
        select(Message.subject)
        .join(MessageRecipient, MessageRecipient.message_id == Message.message_id)
        .where(MessageRecipient.player_id == player.player_id)
        .order_by(Message.message_id)
    ).all()


def in_weeks(weeks):
    return league_now() + timedelta(weeks=weeks)


# --- Reporting ---


def test_a_report_waits_for_the_admin(setup):
    league, alice, bob, match = setup
    assert report(league, match, alice, ' No answer since Monday ').status_code == 200

    [case] = open_cases(league)
    assert case['match']['match_id'] == match.match_id
    [shown] = case['reports']
    assert (shown['reporter_id'], shown['note']) == (alice.player_id, 'No answer since Monday')
    assert league.call('GET', '/no-shows/mine/', alice).json() == [match.match_id]
    assert league.call('GET', '/no-shows/mine/', bob).json() == []
    assert report(league, match, alice).status_code == 400

    # Both can say it was the other one
    assert report(league, match, bob).status_code == 200
    assert [len(c['reports']) for c in open_cases(league)] == [2]


def test_only_the_players_report_and_only_the_admin_decides(setup):
    league, alice, bob, match = setup
    assert report(league, match, league.player('Cara')).status_code == 403
    assert league.call('GET', '/no-shows/', alice).status_code == 403
    assert settle(league, match, 'no_show', bob, who=alice).status_code == 403


# Not last week: on a Monday, players can still report that one
@pytest.mark.parametrize('weeks', [-2, 1])
def test_reports_are_for_the_week_of_the_match(setup, weeks):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=in_weeks(weeks))
    assert report(league, match, alice).status_code == 400
    # The admin can still decide a past one, for a player who texted them
    assert settle(league, match, 'no_show', bob).status_code == (200 if weeks < 0 else 400)


@pytest.mark.parametrize(
    ('now', 'allowed'),
    [
        (datetime(2027, 2, 14, 23, 59), False),  # The Sunday before
        (datetime(2027, 2, 15), True),
        (datetime(2027, 2, 21, 23, 0), True),  # The Sunday it ends
        (datetime(2027, 2, 22, 23, 59), True),
        (datetime(2027, 2, 23), False),
    ],
)
def test_reports_close_at_the_end_of_the_following_monday(setup, monkeypatch, now, allowed):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=datetime(2027, 2, 17))
    monkeypatch.setattr('routers.no_show.league_now', lambda: now)
    assert report(league, match, alice).status_code == (200 if allowed else 400)


def test_a_match_with_a_score_was_played(setup):
    league, alice, bob, match = setup
    assert report(league, match, alice).status_code == 200
    result = games(*[(bob, alice, 1)] * 3)
    league.submit(match, bob, result)
    league.submit(match, alice, result)
    assert open_cases(league) == []
    assert report(league, match, bob).status_code == 400
    assert settle(league, match, 'no_show', bob).status_code == 400


def test_a_score_from_one_player_does_not_hide_the_report(setup):
    league, alice, bob, match = setup
    report(league, match, alice)
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    [case] = open_cases(league)
    assert case['match']['score_status'] == 'pending'

    assert settle(league, match, 'dismissed').status_code == 200
    league.session.refresh(match)
    assert match.score_status == 'pending'

    assert settle(league, match, 'no_show', bob).status_code == 200
    league.session.refresh(match)
    assert match.is_bye and match.player1_id == alice.player_id and match.score_status is None

    # If it was a mistake, they start over: the old score isn't compared with a new one
    remove(league, strikes_of(league, bob)[0])
    result = games(*[(alice, bob, 1)] * 3)
    assert league.submit(match, alice, result).json()['opponent_submitted'] is False
    league.submit(match, bob, result)
    league.session.refresh(match)
    assert match.completed


# --- Deciding ---


@pytest.mark.parametrize('absent_is_first', [True, False])
def test_a_no_show_gives_a_bye_and_a_strike(setup, absent_is_first):
    league, alice, bob, match = setup
    absent, present = (alice, bob) if absent_is_first else (bob, alice)
    report(league, match, present)
    settled = settle(league, match, 'no_show', absent).json()

    assert (settled['is_bye'], settled['player1_id'], settled['player2_id']) == (
        True,
        present.player_id,
        None,
    )
    [strike] = strikes_of(league, absent)
    assert strike.match_id == match.match_id
    assert strike.reason.startswith(f'Missed the match with {present.first_name} Test, the week of')
    assert strikes_of(league, present) == []
    assert open_cases(league) == []
    assert league.call('GET', '/no-shows/mine/', present).json() == []
    assert subjects(league, absent) == ['You got a strike for missing your match']
    assert subjects(league, present) == [f'You have a bye for your match with {absent.first_name} Test']

    url = f'/matches/scores/?session_id={match.session_id}'
    assert present.player_id in [s['player_id'] for s in league.call('GET', url, league.admin).json()]


def test_nobody_gets_a_strike_if_neither_tried(setup):
    league, alice, bob, match = setup
    assert settle(league, match, 'not_played').json()['incompleted']
    assert strikes_of(league, alice) + strikes_of(league, bob) == []
    assert subjects(league, alice) == ["Your match with Bob Test doesn't count"]
    assert subjects(league, bob) == ["Your match with Alice Test doesn't count"]


def test_a_dismissed_report_leaves_the_match_open(setup):
    league, alice, bob, match = setup
    report(league, match, alice)
    settled = settle(league, match, 'dismissed').json()
    assert not (settled['is_bye'] or settled['incompleted'])
    assert open_cases(league) == []
    assert subjects(league, alice) == ['Your match with Bob Test is still on']
    assert subjects(league, bob) == []
    # Things can still go wrong later in the week
    assert report(league, match, alice, 'He never came').status_code == 200
    assert len(open_cases(league)) == 1


def test_the_absent_player_must_be_in_the_match(setup):
    league, _, _, match = setup
    assert settle(league, match, 'no_show', league.player('Cara')).status_code == 400
    assert settle(league, match, 'no_show').status_code == 400


# --- Undoing ---


def test_removing_the_strike_brings_the_match_back(setup):
    league, alice, bob, match = setup
    settle(league, match, 'no_show', alice)
    remove(league, strikes_of(league, alice)[0])
    league.session.refresh(match)
    assert not match.is_bye and match.no_show_strike_id is None
    assert {match.player1_id, match.player2_id} == {alice.player_id, bob.player_id}
    assert match.forfeited_by_player_id is None


def test_a_third_strike_forfeits_the_other_matches(setup):
    league, alice, bob, match = setup
    cara = league.player('Cara')
    later = league.match(alice, cara, scheduled_date=in_weeks(1))
    give(league, alice, 2)
    settle(league, match, 'no_show', alice)
    assert has_forfeited(league.session, alice.player_id, match.session_id)
    league.session.refresh(later)
    assert later.is_bye

    # Taking back another strike ends the forfeit, but they still missed this match
    other, _, for_match = strikes_of(league, alice)
    remove(league, other)
    league.session.refresh(match)
    league.session.refresh(later)
    assert match.is_bye and not later.is_bye

    remove(league, for_match)
    league.session.refresh(match)
    assert not match.is_bye


def test_the_strike_that_forfeited_brings_everything_back(setup):
    league, alice, _, match = setup
    later = league.match(alice, league.player('Cara'), scheduled_date=in_weeks(1))
    give(league, alice, 2)
    settle(league, match, 'no_show', alice)
    remove(league, strikes_of(league, alice)[-1])
    league.session.refresh(match)
    league.session.refresh(later)
    assert not match.is_bye and not later.is_bye


def test_a_player_who_is_still_out_gets_the_match_back_with_the_rest(setup):
    league, alice, _, match = setup
    settle(league, match, 'no_show', alice)
    give(league, alice, 3)
    forfeit_session(league.session, alice, match.session_id, None, Outbox())
    league.session.commit()
    first, *rest = strikes_of(league, alice)
    remove(league, first)
    league.session.refresh(match)
    assert match.is_bye and match.no_show_strike_id is None
    remove(league, rest[0])
    league.session.refresh(match)
    assert not match.is_bye


def test_a_player_who_forfeits_later_keeps_the_bye(setup):
    league, alice, bob, match = setup
    settle(league, match, 'no_show', alice)
    forfeit_session(league.session, bob, match.session_id, None, Outbox())
    league.session.commit()
    league.session.refresh(match)
    assert not match.deleted and match.player1_id == bob.player_id

    # Bob is out, so if Alice did show up, the bye is hers
    remove(league, strikes_of(league, alice)[0])
    league.session.refresh(match)
    assert match.is_bye and match.player1_id == alice.player_id


def test_an_ended_session_catches_up_once_it_is_active_again(setup):
    league, alice, _, match = setup
    settle(league, match, 'no_show', alice)
    url = f'/sessions/{match.session_id}/'
    body = {'name': 'No dues', 'match_time': None, 'dues': 0}
    ended = league.call('PUT', url, league.admin, {**body, 'active': False})
    assert ended.status_code == 200
    remove(league, strikes_of(league, alice)[0])
    league.session.refresh(match)
    assert match.is_bye
    resumed = league.call('PUT', url, league.admin, {**body, 'active': True})
    assert resumed.status_code == 200
    league.session.refresh(match)
    assert not match.is_bye


def test_a_new_schedule_keeps_the_byes_from_past_weeks(setup):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=in_weeks(-1))
    settle(league, match, 'no_show', bob)
    body = {
        'session_id': match.session_id,
        'start_date': league_now().date().isoformat(),
        'send_email': False,
    }
    response = league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    assert response.status_code == 200, response.text
    league.session.refresh(match)
    assert match.is_bye and not match.deleted and match.no_show_strike_id is not None


def test_a_new_schedule_does_not_bring_the_old_match_back(setup):
    league, alice, _, match = setup
    settle(league, match, 'no_show', alice)
    body = {
        'session_id': match.session_id,
        'start_date': league_now().date().isoformat(),
        'send_email': False,
    }
    response = league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    assert response.status_code == 200, response.text
    remove(league, strikes_of(league, alice)[0])
    league.session.refresh(match)
    assert match.deleted


# --- Matches nobody reported ---


def not_played(league, who=None):
    response = league.call('GET', '/no-shows/not-played/', who or league.admin)
    return [m['match_id'] for m in response.json()] if response.status_code == 200 else response


@pytest.mark.parametrize(
    'now, is_listed',
    [
        # Bob can still be reported until the end of Monday
        ('2027-02-22T23:59:00', False),
        ('2027-02-23T00:01:00', True),
    ],
)
def test_a_match_is_missing_its_score_once_it_cannot_be_reported(
    setup, monkeypatch, now, is_listed
):
    league, _, _, match = setup
    match.scheduled_date = datetime(2027, 2, 15)
    league.session.commit()
    monkeypatch.setattr('routers.no_show.league_now', lambda: datetime.fromisoformat(now))
    assert not_played(league) == ([match.match_id] if is_listed else [])


def test_only_unfinished_matches_are_missing_their_scores(league):
    alice, bob, gone = (league.player(name) for name in ('Alice', 'Bob', 'Gone'))
    gone.deleted = True
    then = in_weeks(-3)
    older = league.match(alice, bob, scheduled_date=in_weeks(-4))
    pending = league.match(alice, bob, scheduled_date=then, score_status='pending')
    league.match(alice, bob, scheduled_date=then, completed=True)
    league.match(alice, bob, scheduled_date=then, incompleted=True)
    league.match(alice, bob, scheduled_date=then, deleted=True)
    league.match(alice, bob, scheduled_date=then, score_status='disputed')
    league.match(alice, None, scheduled_date=then)
    # With the scores to settle instead
    league.match(alice, gone, scheduled_date=then, score_status='pending')
    assert not_played(league) == [older.match_id, pending.match_id]

    league.free.active = False
    league.session.commit()
    assert not_played(league) == []


def test_a_reported_match_is_listed_once(setup):
    league, alice, _, match = setup
    report(league, match, alice)
    match.scheduled_date = in_weeks(-2)
    league.session.commit()
    assert len(open_cases(league)) == 1
    assert not_played(league) == []

    # It's still open, and nobody has played it
    settle(league, match, 'dismissed')
    assert not_played(league) == [match.match_id]
    settle(league, match, 'not_played')
    assert not_played(league) == []


def test_only_an_admin_sees_the_missing_scores(setup):
    league, alice, _, _ = setup
    assert not_played(league, alice).status_code == 403
