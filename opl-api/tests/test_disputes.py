"""Settling disputed scores, strikes, and each player's record of disputes."""

import asyncio
from datetime import datetime, timedelta

import pytest
from sqlmodel import Session, select

import services.scheduler
from models import Match, MatchScoreSubmission, Strike
from tests.conftest import games


@pytest.fixture
def setup(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    return league, alice, bob, league.match(alice, bob)


def mismatch(league, match, alice, bob):
    """Alice says she won 3-0; Bob says he did."""
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    subs = league.call('GET', f'/matches/{match.match_id}/submissions/', league.admin).json()
    return {s['submitted_by_player_id']: s for s in subs}


def resolve(league, match, who=None, **body):
    return league.call('POST', f'/matches/{match.match_id}/resolve/', who or league.admin, body)


def record(league, player):
    return league.call('GET', f'/players/{player.player_id}/record/', league.admin).json()


def test_a_mismatch_is_timed_once(setup):
    league, alice, bob, match = setup
    mismatch(league, match, alice, bob)
    first = match.mismatched_at
    assert first is not None
    league.submit(match, alice, games(*[(alice, bob, 2)] * 3))
    league.session.refresh(match)
    assert match.mismatched_at == first
    assert match.disputed_at is None


def test_a_mismatch_the_players_fix_counts_as_a_mismatch_not_a_dispute(setup):
    league, alice, bob, match = setup
    mismatch(league, match, alice, bob)
    league.submit(match, bob, games(*[(alice, bob, 1)] * 3))
    assert match.score_status == 'confirmed'
    for player in (alice, bob):
        assert record(league, player) | {'strikes': []} == {
            'player_id': player.player_id,
            'mismatches': 1,
            'disputes': 0,
            'strikes': [],
        }


def test_escalating_times_the_dispute(setup, monkeypatch):
    league, alice, bob, match = setup
    mismatch(league, match, alice, bob)
    for submission in league.session.exec(select(MatchScoreSubmission)).all():
        submission.needs_review_since = datetime.utcnow() - timedelta(hours=25)
        league.session.add(submission)
    league.session.commit()

    engine = league.session.get_bind()
    monkeypatch.setattr(services.scheduler, 'engine', engine)
    asyncio.run(services.scheduler.escalate_score_mismatches())

    with Session(engine) as fresh:
        assert fresh.get(Match, match.match_id).disputed_at is not None
    assert record(league, alice)['disputes'] == 1
    assert record(league, alice)['mismatches'] == 0


def test_resolving_with_one_players_score_and_a_strike(setup):
    league, alice, bob, match = setup
    subs = mismatch(league, match, alice, bob)
    response = resolve(
        league,
        match,
        submission_id=subs[alice.player_id]['submission_id'],
        strike_player_ids=[bob.player_id],
    )
    assert response.status_code == 200
    assert response.json()['score_status'] == 'confirmed'
    assert response.json()['completed'] is True  # no dues in this session
    assert response.json()['winner_id'] == alice.player_id

    assert record(league, alice)['strikes'] == []
    strikes = record(league, bob)['strikes']
    assert len(strikes) == 1
    assert strikes[0]['active'] is True
    assert strikes[0]['match_id'] == match.match_id
    assert strikes[0]['given_by_user_id'] == league.admin.user_id
    # Settled by the admin, so it counts as a dispute
    assert record(league, bob)['disputes'] == 1


def test_voiding_a_match(setup):
    league, alice, bob, match = setup
    mismatch(league, match, alice, bob)
    response = resolve(league, match, strike_player_ids=[alice.player_id, bob.player_id])
    assert response.status_code == 200
    assert response.json()['incompleted'] is True
    assert response.json()['score_status'] is None
    assert response.json()['completed'] is False
    statuses = {s.status for s in league.session.exec(select(MatchScoreSubmission))}
    assert statuses == {'rejected'}
    assert len(league.session.exec(select(Strike)).all()) == 2

    # The players can't score it again
    again = league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    assert again.status_code == 400
    assert resolve(league, match).status_code == 200  # still unsettled, so it can be revisited


def test_only_admins_resolve_and_only_the_players_get_strikes(setup):
    league, alice, bob, match = setup
    subs = mismatch(league, match, alice, bob)
    mine = subs[alice.player_id]['submission_id']
    assert resolve(league, match, alice, submission_id=mine).status_code == 403
    cara = league.player('Cara')
    assert resolve(league, match, strike_player_ids=[cara.player_id]).status_code == 400
    assert resolve(league, match, submission_id=mine).status_code == 200
    assert resolve(league, match, submission_id=mine).status_code == 400  # already settled


def test_strikes_last_six_months_and_can_be_removed(league):
    alice = league.player('Alice')
    old = league._save(
        Strike(
            player_id=alice.player_id,
            reason='old',
            given_at=datetime.utcnow() - timedelta(days=200),
        )
    )
    recent = league._save(Strike(player_id=alice.player_id, reason='recent'))

    strikes = record(league, alice)['strikes']
    assert [(s['reason'], s['active']) for s in strikes] == [('recent', True), ('old', False)]

    response = league.call('DELETE', f'/strikes/{recent.strike_id}/', league.admin)
    assert response.status_code == 200
    assert response.json()['active'] is False
    assert response.json()['removed_at'] is not None
    assert league.call('DELETE', f'/strikes/{old.strike_id}/', alice).status_code == 403
    assert all(not s['active'] for s in record(league, alice)['strikes'])


def test_records_are_for_admins(setup):
    league, alice, _, _ = setup
    assert league.call('GET', f'/players/{alice.player_id}/record/', alice).status_code == 403
    assert league.call('GET', '/players/9999/record/', league.admin).status_code == 404
