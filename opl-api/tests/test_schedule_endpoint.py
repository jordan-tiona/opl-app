from collections import Counter
from datetime import datetime

import pytest
from sqlalchemy import text
from sqlmodel import select

from models import Match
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


@pytest.mark.parametrize('started_by', ['score', 'payment'])
def test_rescheduling_refuses_to_drop_scores_or_payments(league, started_by):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob, league.paid)
    if started_by == 'score':
        response = league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    else:
        response = league.pay(match, alice)
    assert response.status_code == 200

    response = schedule(league, session_id=league.paid.session_id)
    assert response.status_code == 409
    league.session.refresh(match)
    assert match.deleted is False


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
