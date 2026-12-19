from collections import Counter
from datetime import datetime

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


def test_rescheduling_replaces_unplayed_matches_only(league):
    players = [league.player(name) for name in ('Alice', 'Bob', 'Cara', 'Dan')]
    schedule(league)
    played = league.session.exec(select(Match)).first()
    by_id = {p.player_id: p for p in players}
    winner, loser = by_id[played.player1_id], by_id[played.player2_id]
    league.admin_score(played, games(*[(winner, loser, 1)] * 3))

    schedule(league)

    assert Counter(m.completed for m in league.session.exec(select(Match)).all()) == {
        True: 1,
        False: 12,
    }


def test_skips_deleted_players_and_inactive_divisions(league):
    alice = league.player('Alice')
    league.player('Bob')
    league.player('Cara')
    league.call('DELETE', f'/players/{alice.player_id}/', league.admin)
    assert len(schedule(league).json()) == 2

    league.division.active = False
    league.session.add(league.division)
    league.session.commit()
    assert schedule(league).status_code == 404


def test_unknown_session(league):
    assert schedule(league, session_id=999).status_code == 404
