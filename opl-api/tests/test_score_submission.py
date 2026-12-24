"""Both players submit a score; matching scores confirm, others go to review."""

from datetime import datetime, timedelta

import pytest
from sqlmodel import Session, select

import services.scheduler
import services.scoring
from models import Match, MatchScoreSubmission, MessageRecipient
from services.scoring import LEAGUE_TZ
from tests.conftest import games


@pytest.fixture
def setup(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    return league, alice, bob, league.match(alice, bob)


def test_first_submission_waits_for_the_opponent(setup):
    league, alice, bob, match = setup
    response = league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    assert response.status_code == 200
    assert response.json()['my_submission']['status'] == 'pending'
    assert match.score_status == 'pending'
    assert match.completed is False


def test_only_the_opponent_can_see_a_score_waiting_for_them(setup):
    league, alice, bob, match = setup
    url = f'/matches/{match.match_id}/score/'
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))

    seen = league.call('GET', url, bob).json()
    assert seen['my_submission'] is None
    assert seen['opponent_submission']['submitted_by_player_id'] == alice.player_id
    assert league.call('GET', url, league.player('Cara')).json()['opponent_submission'] is None

    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    assert league.call('GET', url, bob).json()['opponent_submission'] is not None


def test_matching_scores_complete_a_match_without_dues(setup):
    league, alice, bob, match = setup
    result = games((bob, alice, 2), *[(alice, bob, 1)] * 3)
    league.submit(match, alice, result)
    response = league.submit(match, bob, result)

    assert response.json()['my_submission']['status'] == 'confirmed'
    assert match.score_status == 'confirmed'
    assert match.completed is True
    assert match.winner_id == alice.player_id
    assert (alice.games_played, bob.games_played) == (4, 4)
    assert alice.rating > 600 > bob.rating


@pytest.mark.parametrize('difference', ['winner', 'balls'])
def test_different_scores_go_to_review_and_notify_both(setup, difference):
    league, alice, bob, match = setup
    theirs = (bob, alice, 1) if difference == 'winner' else (alice, bob, 5)
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    league.submit(match, bob, games(*[theirs] * 3))

    assert match.score_status == 'needs_review'
    assert match.completed is False
    assert (alice.rating, bob.rating) == (600, 600)
    notified = {r.player_id for r in league.session.exec(select(MessageRecipient)).all()}
    assert notified == {alice.player_id, bob.player_id}


def test_resubmitting_the_agreed_score_resolves_a_review(setup):
    league, alice, bob, match = setup
    agreed = games(*[(alice, bob, 1)] * 3)
    league.submit(match, alice, agreed)
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    league.submit(match, bob, agreed)

    assert match.completed is True
    assert alice.games_played == 3
    assert len(league.session.exec(select(MatchScoreSubmission)).all()) == 2


def test_cannot_submit_after_completion(setup):
    league, alice, bob, match = setup
    result = games(*[(alice, bob, 1)] * 3)
    league.submit(match, alice, result)
    league.submit(match, bob, result)
    assert league.submit(match, alice, result).status_code == 400
    assert alice.games_played == 3


def test_only_participants_can_submit(setup):
    league, alice, bob, match = setup
    cara = league.player('Cara')
    result = games(*[(alice, bob, 1)] * 3)
    assert league.submit(match, cara, result).status_code == 403
    assert league.submit(match, league.admin, result).status_code == 403
    assert league.submit(match, alice, games(*[(alice, cara, 1)] * 3)).status_code == 400
    assert league.submit(match, alice, games(*[(alice, alice, 1)] * 3)).status_code == 400


def test_byes_cannot_be_scored(setup):
    league, alice, bob, _ = setup
    bye = league.match(alice, None)
    assert league.submit(bye, alice, games(*[(alice, bob, 1)] * 3)).status_code == 400


def freeze(monkeypatch, moment):
    """Make it the given moment, in Colorado local time."""

    class Frozen(datetime):
        @classmethod
        def now(cls, tz=None):
            return moment.replace(tzinfo=LEAGUE_TZ).astimezone(tz)

    monkeypatch.setattr(services.scoring, 'datetime', Frozen)


@pytest.mark.parametrize(
    ('now', 'allowed'),
    [
        (datetime(2026, 3, 1, 23, 59), False),  # Sunday before
        (datetime(2026, 3, 2, 0, 0), True),  # Monday
        (datetime(2026, 3, 8, 23, 59), True),  # Sunday
        (datetime(2026, 3, 9, 0, 1), False),  # Monday after
    ],
)
def test_scoring_is_open_monday_to_sunday_of_the_match_week(setup, monkeypatch, now, allowed):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=datetime(2026, 3, 3, 19, 0))
    freeze(monkeypatch, now)
    response = league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    assert response.status_code == (200 if allowed else 400)


def test_scoring_is_open_on_sunday_evening_in_colorado(setup, monkeypatch):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=datetime(2026, 3, 3, 19, 0))
    freeze(monkeypatch, datetime(2026, 3, 8, 20, 0))  # already Monday in UTC
    assert league.submit(match, alice, games(*[(alice, bob, 1)] * 3)).status_code == 200


def test_a_mismatch_can_be_corrected_after_the_week_ends(setup, monkeypatch):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=datetime(2026, 3, 3, 19, 0))
    right = games(*[(alice, bob, 1)] * 3)
    freeze(monkeypatch, datetime(2026, 3, 8, 22, 0))  # Sunday
    league.submit(match, alice, right)
    league.submit(match, bob, games(*[(alice, bob, 2)] * 3))
    assert match.score_status == 'needs_review'

    freeze(monkeypatch, datetime(2026, 3, 9, 8, 0))  # Monday
    assert league.submit(match, bob, right).status_code == 200
    assert match.completed is True


def test_only_a_mismatch_can_be_corrected_after_the_week_ends(setup, monkeypatch):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=datetime(2026, 3, 3, 19, 0))
    result = games(*[(alice, bob, 1)] * 3)
    freeze(monkeypatch, datetime(2026, 3, 8, 22, 0))
    league.submit(match, alice, result)

    freeze(monkeypatch, datetime(2026, 3, 9, 8, 0))
    assert league.submit(match, alice, result).status_code == 400
    assert league.submit(match, bob, result).status_code == 400


def test_resubmitting_does_not_restart_the_24_hours(setup):
    league, alice, bob, match = setup
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    league.submit(match, bob, games(*[(alice, bob, 2)] * 3))
    first = datetime.utcnow() - timedelta(hours=20)
    match.mismatched_at = first
    league.session.add(match)
    league.session.commit()

    league.submit(match, bob, games(*[(alice, bob, 3)] * 3))
    assert match.score_status == 'needs_review'
    rows = league.session.exec(select(MatchScoreSubmission)).all()
    assert [s.needs_review_since for s in rows] == [first, first]


@pytest.mark.parametrize(('hours', 'status'), [(23, 'needs_review'), (25, 'disputed')])
def test_mismatch_escalates_after_24_hours(setup, monkeypatch, hours, status):
    import asyncio

    league, alice, bob, match = setup
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    for submission in league.session.exec(select(MatchScoreSubmission)).all():
        submission.needs_review_since = datetime.utcnow() - timedelta(hours=hours)
        league.session.add(submission)
    league.session.commit()

    engine = league.session.get_bind()
    monkeypatch.setattr(services.scheduler, 'engine', engine)
    asyncio.run(services.scheduler.escalate_score_mismatches())

    with Session(engine) as fresh:
        assert fresh.get(Match, match.match_id).score_status == status


# --- Accepting the opponent's score ---


def agree(league, match, submission, who):
    url = f'/matches/{match.match_id}/score/{submission["submission_id"]}/accept/'
    return league.call('POST', url, who)


def test_accepting_the_opponents_score_confirms_it(setup):
    league, alice, bob, match = setup
    result = games((bob, alice, 2), *[(alice, bob, 1)] * 3)
    hers = league.submit(match, alice, result).json()['my_submission']
    response = agree(league, match, hers, bob)

    assert response.status_code == 200
    seen = response.json()
    assert seen['my_submission']['status'] == seen['opponent_submission']['status'] == 'confirmed'
    assert seen['my_submission']['games_json'] == hers['games_json']
    assert match.completed is True
    assert match.winner_id == alice.player_id
    assert (alice.games_played, bob.games_played) == (4, 4)
    assert agree(league, match, hers, bob).status_code == 400
    assert alice.games_played == 4


def test_an_accepted_score_still_waits_for_dues(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob, league.paid)
    hers = league.submit(match, alice, games(*[(alice, bob, 1)] * 3)).json()['my_submission']
    agree(league, match, hers, bob)
    assert (match.score_status, match.completed) == ('confirmed', False)


def test_a_score_can_be_accepted_after_the_week_ends(setup, monkeypatch):
    league, alice, bob, _ = setup
    match = league.match(alice, bob, scheduled_date=datetime(2026, 3, 3, 19, 0))
    result = games(*[(alice, bob, 1)] * 3)
    freeze(monkeypatch, datetime(2026, 3, 8, 22, 0))  # Sunday
    hers = league.submit(match, alice, result).json()['my_submission']

    freeze(monkeypatch, datetime(2026, 3, 9, 8, 0))  # Monday
    assert league.submit(match, bob, result).status_code == 400
    assert agree(league, match, hers, bob).status_code == 200
    assert match.completed is True


def test_cannot_accept_a_score_that_was_changed_since(setup):
    league, alice, bob, match = setup
    old = league.submit(match, alice, games(*[(alice, bob, 1)] * 3)).json()['my_submission']
    # Without a newer score in the table, SQLite would use the old one's ID again
    league.submit(league.match(alice, bob), alice, games(*[(alice, bob, 1)] * 3))
    new = league.submit(match, alice, games(*[(alice, bob, 2)] * 3)).json()['my_submission']

    assert agree(league, match, old, bob).status_code == 409
    assert match.score_status == 'pending'
    assert agree(league, match, new, bob).status_code == 200


def test_only_the_opponent_can_accept_a_score(setup):
    league, alice, bob, match = setup
    hers = league.submit(match, alice, games(*[(alice, bob, 1)] * 3)).json()['my_submission']

    assert agree(league, match, hers, alice).status_code == 404
    assert agree(league, match, hers, league.player('Cara')).status_code == 403
    assert agree(league, match, hers, league.admin).status_code == 403
    assert agree(league, match, hers, None).status_code in (401, 403)
    assert match.score_status == 'pending'


def test_accepting_settles_scores_that_did_not_match(setup):
    league, alice, bob, match = setup
    hers = league.submit(match, alice, games(*[(alice, bob, 1)] * 3)).json()['my_submission']
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    assert agree(league, match, hers, bob).status_code == 200

    assert match.completed is True
    assert match.winner_id == alice.player_id
    assert len(league.session.exec(select(MatchScoreSubmission)).all()) == 2


# --- An admin settling a dispute ---


def submissions(league, match, who):
    return league.call('GET', f'/matches/{match.match_id}/submissions/', who)


def accept(league, match, submission, who):
    url = f'/matches/{match.match_id}/submissions/{submission["submission_id"]}/accept/'
    return league.call('PUT', url, who)


def dispute(league, match, alice, bob):
    """Alice says she won 3-0 and Bob says he did. Returns their submissions."""
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    return submissions(league, match, league.admin).json()


def test_only_admins_can_see_and_accept_submissions(setup):
    league, alice, bob, match = setup
    hers, his = dispute(league, match, alice, bob)
    assert submissions(league, match, alice).status_code == 403
    assert accept(league, match, hers, alice).status_code == 403
    assert hers['submitted_by_player_id'] == alice.player_id
    assert his['submitted_by_player_id'] == bob.player_id


def test_accepted_scores_count_even_when_submitted_second(setup):
    league, alice, bob, match = setup
    _, his = dispute(league, match, alice, bob)
    assert accept(league, match, his, league.admin).status_code == 200
    assert match.completed is True
    assert match.winner_id == bob.player_id
    assert bob.rating > 600 > alice.rating
    assert accept(league, match, his, league.admin).status_code == 400


def test_accepted_scores_still_wait_for_dues(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob, league.paid)
    _, his = dispute(league, match, alice, bob)
    accept(league, match, his, league.admin)
    assert (match.score_status, match.completed) == ('confirmed', False)

    for player in (alice, bob):
        assert league.pay(match, player).status_code == 200
        league.confirm_payment(match, player)
    assert match.completed is True
    assert match.winner_id == bob.player_id


def test_one_players_scores_can_be_accepted_if_the_other_never_submits(setup):
    league, alice, bob, match = setup
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    (hers,) = submissions(league, match, league.admin).json()
    assert accept(league, match, hers, league.admin).status_code == 200
    assert match.winner_id == alice.player_id


def test_cannot_accept_another_matchs_scores(setup):
    league, alice, bob, match = setup
    hers, _ = dispute(league, match, alice, bob)
    other = league.match(alice, bob)
    assert accept(league, other, hers, league.admin).status_code == 404
