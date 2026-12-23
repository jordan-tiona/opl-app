"""scripts/undo_match.py, for a result entered on the wrong match."""

import sys
from datetime import timedelta
from pathlib import Path

import pytest
from sqlmodel import select

from models import Game, MatchScoreSubmission
from tests.conftest import games

SCRIPTS = str(Path(__file__).parent.parent / 'scripts')


@pytest.fixture
def undo(league, monkeypatch):
    monkeypatch.syspath_prepend(SCRIPTS)
    import undo_match

    monkeypatch.setattr(undo_match, 'engine', league.session.get_bind())
    monkeypatch.setattr('builtins.input', lambda _: 'y')

    def _undo(match):
        undo_match.undo_match(match.match_id)
        league.session.expire_all()

    yield _undo
    sys.modules.pop('undo_match', None)


def test_undoing_a_match_resets_it_and_the_players_next_weights(league, undo):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    upcoming = league.match(alice, bob, scheduled_date=match.scheduled_date + timedelta(weeks=1))
    for player in (alice, bob):
        league.submit(match, player, games(*[(alice, bob, 8)] * 3))
    assert match.completed is True
    assert (upcoming.player1_weight, upcoming.player2_weight) != (8, 8)

    undo(match)
    assert (alice.rating, alice.games_played, bob.rating, bob.games_played) == (600, 0, 600, 0)
    assert (upcoming.player1_weight, upcoming.player2_weight) == (8, 8)
    assert upcoming.player1_rating == 600
    assert (match.completed, match.score_status) == (False, None)
    for table in (Game, MatchScoreSubmission):
        assert league.session.exec(select(table)).all() == []

    # So it can be marked as not played, or scored again
    url = f'/matches/{match.match_id}/incompleted/'
    assert league.call('PATCH', url, league.admin).status_code == 200
    assert league.admin_score(match, games(*[(bob, alice, 1)] * 3)).status_code == 200
