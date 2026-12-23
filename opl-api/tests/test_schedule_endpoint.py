from collections import Counter
from datetime import datetime, timedelta

import pytest
from sqlalchemy import text
from sqlmodel import select

from models import Forfeit, Match
from services.conduct import Outbox, forfeit_session, reverse_forfeit
from services.scoring import league_now
from tests.conftest import games


def schedule(league, **body):
    payload = {'session_id': league.free.session_id, 'start_date': '2026-03-05T00:00:00', **body}
    return league.call('POST', '/matches/schedule-round-robin/', league.admin, payload)


def test_matches_fall_on_the_divisions_night(league):
    for name in ('Alice', 'Bob', 'Cara', 'Dan'):
        league.player(name)
    response = schedule(league)
    assert response.status_code == 200
    dates = [datetime.fromisoformat(m['scheduled_date']) for m in response.json()]
    assert len(dates) == 12
    assert min(dates) == datetime(2026, 3, 3)  # the Tuesday of that week
    assert {d.weekday() for d in dates} == {1}


def test_weeks_sets_the_session_length(league):
    for name in ('Alice', 'Bob', 'Cara', 'Dan'):
        league.player(name)
    response = schedule(league, weeks=5)
    assert response.status_code == 200
    assert len({m['scheduled_date'] for m in response.json()}) == 5
    assert len(response.json()) == 10

    assert schedule(league, weeks=0).status_code == 422
    assert schedule(league, weeks=53).status_code == 422


def test_rescheduling_replaces_unplayed_matches_only(league):
    players = [league.player(name) for name in ('Alice', 'Bob', 'Cara', 'Dan')]
    schedule(league)
    played = league.session.exec(select(Match)).first()
    by_id = {p.player_id: p for p in players}
    winner, loser = by_id[played.player1_id], by_id[played.player2_id]
    league.admin_score(played, games(*[(winner, loser, 1)] * 3))

    schedule(league)

    current = league.session.exec(select(Match).where(Match.deleted == False)).all()  # noqa: E712
    assert Counter(m.completed for m in current) == {True: 1, False: 12}


def current_byes(league, player):
    return league.session.exec(
        select(Match.match_id).where(
            Match.is_bye,
            Match.deleted == False,  # noqa: E712
            Match.player1_id == player.player_id,
        )
    ).all()


def test_rescheduling_keeps_byes_from_before_the_new_schedule(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    now = league_now()
    week = timedelta(weeks=1)
    earned = league.match(alice, None, scheduled_date=now - week)
    played = league.match(alice, bob, scheduled_date=now - week)
    league.admin_score(played, games(*[(alice, bob, 1)] * 3))
    # From a match whose scores were voided, which doesn't stop the rescheduling either
    voided = league.match(alice, bob, scheduled_date=now - 2 * week)
    league.submit(voided, alice, games(*[(alice, bob, 1)] * 3))
    voided.player2_id, voided.is_bye = None, True
    voided.forfeited_by_player_id = bob.player_id
    league.session.add(voided)
    league.session.commit()
    this_week = league.match(alice, None, scheduled_date=now)
    league.match(alice, None, scheduled_date=now + week)

    kept = {earned.match_id, voided.match_id, this_week.match_id}
    assert schedule(league, start_date=(now + week).isoformat()).status_code == 200
    assert set(current_byes(league, alice)) == kept

    # Starting this week replaces this week's bye, so nobody has two
    assert schedule(league, start_date=now.isoformat()).status_code == 200
    assert set(current_byes(league, alice)) == kept - {this_week.match_id}


def test_rescheduling_far_ahead_drops_byes_that_have_not_happened(league):
    alice, _ = league.player('Alice'), league.player('Bob')
    now = league_now()
    league.match(alice, None, scheduled_date=now + timedelta(weeks=1))
    assert schedule(league, start_date=(now + timedelta(weeks=4)).isoformat()).status_code == 200
    assert current_byes(league, alice) == []


def test_players_who_forfeited_are_left_out_until_they_are_back(league):
    alice, *_ = (league.player(name) for name in ('Alice', 'Bob', 'Cara', 'Dan'))
    session_id = league.free.session_id
    assert forfeit_session(league.session, alice, session_id, None, Outbox())
    league.session.commit()

    def is_scheduled(**body):
        matches = schedule(league, **body).json()
        return alice.player_id in {m[p] for m in matches for p in ('player1_id', 'player2_id')}

    assert is_scheduled() is False
    assert is_scheduled(session_id=league.paid.session_id) is True  # only out of that session

    reverse_forfeit(league.session, league.session.exec(select(Forfeit)).one())
    league.session.commit()
    assert is_scheduled() is True


def test_rescheduling_works_when_players_have_chatted(league):
    # SQLite ignores foreign keys by default; Postgres never does.
    league.session.exec(text('PRAGMA foreign_keys=ON'))
    alice, bob = league.player('Alice'), league.player('Bob')
    old = league.match(alice, bob)
    body = {'body': 'Tuesday at 7?'}
    assert league.call('POST', f'/match-messages/{old.match_id}/', alice, body).status_code == 200

    assert schedule(league).status_code == 200
    league.session.refresh(old)
    assert old.deleted is True


@pytest.mark.parametrize('waiting_for', ['score', 'dues'])
def test_rescheduling_refuses_to_drop_scores_or_payments(league, waiting_for):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob, league.paid)
    result = games(*[(alice, bob, 1)] * 3)
    assert league.submit(match, alice, result).status_code == 200
    if waiting_for == 'dues':
        league.submit(match, bob, result)
        assert league.pay(match, alice).status_code == 200

    response = schedule(league, session_id=league.paid.session_id)
    assert response.status_code == 409
    league.session.refresh(match)
    assert match.deleted is False


@pytest.mark.parametrize('how', ['voided', 'not played'])
def test_rescheduling_keeps_settled_matches_without_a_result(league, how):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob, league.paid)
    url = f'/matches/{match.match_id}'
    if how == 'voided':
        league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
        league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
        assert league.call('POST', f'{url}/resolve/', league.admin, {}).status_code == 200
    else:
        assert league.call('PATCH', f'{url}/incompleted/', league.admin).status_code == 200

    assert schedule(league, session_id=league.paid.session_id).status_code == 200
    league.session.refresh(match)
    assert (match.deleted, match.incompleted) == (False, True)


@pytest.mark.parametrize('underway', [True, False])
def test_rescheduling_from_next_week_keeps_this_weeks_matches(league, underway):
    alice, bob = league.player('Alice'), league.player('Bob')
    now, week = league_now(), timedelta(weeks=1)
    last_week, this_week, next_week = (
        league.match(alice, bob, scheduled_date=now + n * week) for n in (-1, 0, 1)
    )
    # Scored already, which doesn't get in the way either
    result = games(*[(alice, bob, 1)] * 3)
    league.submit(this_week, alice, result)
    if underway:
        league.admin_score(league.match(alice, bob, scheduled_date=now - week), result)

    assert schedule(league, start_date=(now + week).isoformat()).status_code == 200
    league.session.expire_all()
    # If nobody has played, last week's are from a schedule with the wrong dates
    deleted = [m.deleted for m in (last_week, this_week, next_week)]
    assert deleted == [not underway, False, True]


def test_a_bye_from_a_voided_match_stays_so_the_dispute_does_too(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    league.player('Cara')
    match = league.match(alice, bob)
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    assert forfeit_session(league.session, bob, league.free.session_id, None, Outbox())
    league.session.commit()
    league.call('POST', f'/matches/{match.match_id}/resolve/', league.admin, {})
    league.session.refresh(match)
    assert match.is_bye is True

    # Still a bye if the new schedule starts later, but not next to a new match
    next_week = league_now() + timedelta(weeks=1)
    assert schedule(league, start_date=next_week.isoformat()).status_code == 200
    league.session.expire_all()
    assert (match.is_bye, match.forfeited_by_player_id) == (True, bob.player_id)

    assert schedule(league, start_date=league_now().isoformat()).status_code == 200
    league.session.expire_all()
    assert (match.is_bye, match.incompleted, match.deleted) == (False, True, False)
    assert {match.player1_id, match.player2_id} == {alice.player_id, bob.player_id}


def test_skips_deleted_players_and_inactive_divisions(league):
    alice = league.player('Alice')
    league.player('Bob')
    league.player('Cara')
    league.call('DELETE', f'/players/{alice.player_id}/', league.admin)
    assert len(schedule(league).json()) == 2

    league.division.active = False
    league.session.add(league.division)
    league.session.commit()
    assert schedule(league).status_code == 400


def test_schedules_only_the_sessions_divisions(league):
    league.player('Alice')
    league.player('Bob')
    other = league.call('POST', '/divisions/', league.admin, {'name': 'Other'}).json()
    for name in ('Cara', 'Dan'):
        player = league.player(name)
        base = '/divisions/{}/players/{}/'
        url = base.format(league.division.division_id, player.player_id)
        league.call('DELETE', url, league.admin)
        league.call('POST', base.format(other['division_id'], player.player_id), league.admin)

    assert {m['division_id'] for m in schedule(league).json()} == {league.division.division_id}


def test_unknown_session(league):
    assert schedule(league, session_id=999).status_code == 404
