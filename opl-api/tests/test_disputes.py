"""Settling disputed scores, strikes, and each player's record of disputes."""

import asyncio
from datetime import datetime, timedelta

import pytest
from sqlmodel import Session, select

import services.scheduler
from models import (
    Forfeit,
    Match,
    MatchScoreSubmission,
    Message,
    MessageRecipient,
    Player,
    Strike,
)
from services.conduct import Outbox, give_strike
from services.scoring import LEAGUE_TZ, league_now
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


# --- Settling by the rules after 24 hours ---


def run_escalation(league, monkeypatch, hours=25):
    for submission in league.session.exec(select(MatchScoreSubmission)).all():
        if submission.status == 'needs_review':
            submission.needs_review_since = datetime.utcnow() - timedelta(hours=hours)
            league.session.add(submission)
    league.session.commit()
    monkeypatch.setattr(services.scheduler, 'engine', league.session.get_bind())
    asyncio.run(services.scheduler.escalate_score_mismatches())
    league.session.expire_all()


def messages_to(league, player):
    return [
        m.subject
        for m in league.session.exec(
            select(Message)
            .join(MessageRecipient, MessageRecipient.message_id == Message.message_id)
            .where(MessageRecipient.player_id == player.player_id)
        )
    ]


def disagree_on_a_winner(league, match, alice, bob):
    """Both say 5 games, but disagree on who won the last: 3-2 Alice, or 3-2 Bob."""
    start = [(alice, bob, 1), (alice, bob, 2), (bob, alice, 1), (bob, alice, 3)]
    league.submit(match, alice, games(*start, (alice, bob, 2)))
    league.submit(match, bob, games(*start, (bob, alice, 2)))


def test_a_disagreement_over_balls_left_uses_the_closer_score(setup, monkeypatch):
    league, alice, bob, match = setup
    league.submit(match, alice, games((alice, bob, 2), (alice, bob, 3), (alice, bob, 1)))
    league.submit(match, bob, games((alice, bob, 2), (alice, bob, 5), (alice, bob, 1)))
    run_escalation(league, monkeypatch)

    match = league.session.get(Match, match.match_id)
    assert match.score_status == 'confirmed'
    assert match.completed is True
    assert match.dispute_outcome == 'adjusted'
    assert match.disputed_at is not None
    subs = {
        s.submitted_by_player_id: s.status
        for s in league.session.exec(select(MatchScoreSubmission))
    }
    assert subs == {alice.player_id: 'confirmed', bob.player_id: 'rejected'}
    assert league.session.exec(select(Strike)).all() == []
    assert any(s.startswith('Score settled') for s in messages_to(league, bob))


def test_a_disagreement_over_who_won_a_game_voids_it_with_a_strike_each(setup, monkeypatch):
    league, alice, bob, match = setup
    disagree_on_a_winner(league, match, alice, bob)
    run_escalation(league, monkeypatch)

    match = league.session.get(Match, match.match_id)
    assert match.incompleted is True
    assert match.completed is False
    assert match.score_status is None
    assert match.dispute_outcome == 'voided'
    strikes = league.session.exec(select(Strike)).all()
    assert sorted(s.player_id for s in strikes) == sorted([alice.player_id, bob.player_id])
    assert all(s.given_by_user_id is None and s.match_id == match.match_id for s in strikes)
    assert any(s.startswith('Match voided') for s in messages_to(league, alice))
    # One strike each: no warning yet
    assert not any(s.startswith('Warning') for s in messages_to(league, alice))


def mark_not_played(league, match):
    return league.call('PATCH', f'/matches/{match.match_id}/incompleted/', league.admin)


def test_a_match_with_a_score_cannot_be_marked_as_not_played(setup):
    league, alice, bob, match = setup
    result = games(*[(alice, bob, 1)] * 3)
    league.submit(match, alice, result)
    assert mark_not_played(league, match).status_code == 400
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    assert mark_not_played(league, match).status_code == 400
    assert {s.status for s in league.session.exec(select(MatchScoreSubmission))} == {'needs_review'}

    # Agreed, and only waiting for dues
    paid = league.match(alice, bob, league.paid)
    for player in (alice, bob):
        league.submit(paid, player, result)
    assert mark_not_played(league, paid).status_code == 400
    assert paid.score_status == 'confirmed'


def test_no_strikes_for_a_mismatch_the_admin_voided(setup, monkeypatch):
    league, alice, bob, match = setup
    disagree_on_a_winner(league, match, alice, bob)
    assert resolve(league, match).status_code == 200
    run_escalation(league, monkeypatch)

    match = league.session.get(Match, match.match_id)
    assert (match.incompleted, match.score_status, match.dispute_outcome) == (True, None, 'admin')
    assert league.session.exec(select(Strike)).all() == []


def test_a_match_marked_as_not_played_can_still_get_a_score(setup):
    league, alice, bob, match = setup
    assert mark_not_played(league, match).json()['incompleted'] is True
    result = games(*[(alice, bob, 1)] * 3)
    assert league.admin_score(match, result).json()['incompleted'] is False
    assert match.completed is True


def test_a_voided_match_can_be_overturned(setup, monkeypatch):
    league, alice, bob, match = setup
    disagree_on_a_winner(league, match, alice, bob)
    run_escalation(league, monkeypatch)

    subs = {
        s.submitted_by_player_id: s.submission_id
        for s in league.session.exec(select(MatchScoreSubmission))
    }
    response = resolve(league, match, submission_id=subs[alice.player_id])
    assert response.status_code == 200
    assert response.json()['completed'] is True
    assert response.json()['winner_id'] == alice.player_id

    alices = league.session.exec(select(Strike).where(Strike.player_id == alice.player_id)).one()
    assert league.call('DELETE', f'/strikes/{alices.strike_id}/', league.admin).status_code == 200
    assert record(league, alice)['strikes'][0]['active'] is False


def test_bigger_disagreements_go_to_the_admin(setup, monkeypatch):
    league, alice, bob, match = setup
    league.submit(match, alice, games((alice, bob, 2), (alice, bob, 3), (alice, bob, 1)))
    league.submit(match, bob, games((alice, bob, 4), (alice, bob, 5), (alice, bob, 1)))
    run_escalation(league, monkeypatch)

    match = league.session.get(Match, match.match_id)
    assert match.score_status == 'disputed'
    assert match.dispute_outcome == 'admin'
    assert league.session.exec(select(Strike)).all() == []


def test_a_different_number_of_games_goes_to_the_admin(setup, monkeypatch):
    league, alice, bob, match = setup
    league.submit(match, alice, games((alice, bob, 2), (alice, bob, 3), (alice, bob, 1)))
    league.submit(
        match, bob, games((alice, bob, 2), (bob, alice, 3), (alice, bob, 1), (alice, bob, 1))
    )
    run_escalation(league, monkeypatch)
    assert league.session.get(Match, match.match_id).score_status == 'disputed'


# --- What strikes lead to ---


def old_strike(league, player, days=30):
    return league._save(
        Strike(
            player_id=player.player_id,
            reason='Earlier dispute',
            given_at=datetime.utcnow() - timedelta(days=days),
        )
    )


def test_a_second_strike_brings_a_warning(setup, monkeypatch):
    league, alice, bob, match = setup
    old_strike(league, bob)
    old_strike(league, alice, days=200)  # expired, so it doesn't count
    disagree_on_a_winner(league, match, alice, bob)
    run_escalation(league, monkeypatch)

    assert 'Warning: you have two strikes' in messages_to(league, bob)
    assert 'Warning: you have two strikes' not in messages_to(league, alice)


def test_a_third_strike_forfeits_the_rest_of_the_session(league, monkeypatch):
    alice, bob, cara, dave, erin, fred = (
        league.player(n) for n in ('Alice', 'Bob', 'Cara', 'Dave', 'Erin', 'Fred')
    )
    now = datetime.now(LEAGUE_TZ).replace(tzinfo=None)
    week = timedelta(weeks=1)
    old_strike(league, alice)
    old_strike(league, alice, days=60)

    this_week = league.match(alice, bob)
    next_week = league.match(cara, alice, scheduled_date=now + week)
    played = league.match(alice, dave, scheduled_date=now - week, completed=True)
    voided_before = league.match(
        erin, alice, scheduled_date=now - 2 * week, incompleted=True, disputed_at=now - week
    )
    never_played = league.match(alice, fred, scheduled_date=now - 3 * week)
    own_bye = league.match(alice, None, scheduled_date=now + 2 * week)

    disagree_on_a_winner(league, this_week, alice, bob)
    run_escalation(league, monkeypatch)

    def get(m):
        return league.session.get(Match, m.match_id)

    # Byes for everyone with a match left against her, or one voided in a dispute with her
    for match, opponent in ((this_week, bob), (next_week, cara), (voided_before, erin)):
        bye = get(match)
        assert (bye.is_bye, bye.player1_id, bye.player2_id) == (True, opponent.player_id, None)
        assert bye.forfeited_by_player_id == alice.player_id
        assert bye.incompleted is False
    assert get(played).is_bye is False
    assert get(never_played).is_bye is False
    assert get(own_bye).deleted is True

    forfeits = league.call('GET', f'/sessions/{league.free.session_id}/forfeits/', bob).json()
    assert [f['player_id'] for f in forfeits] == [alice.player_id]
    # Byes from weeks that have started count in the standings; next week's doesn't yet
    scores = league.call('GET', f'/matches/scores/?session_id={league.free.session_id}', bob).json()
    byes = {s['player_id']: s['byes'] for s in scores}
    assert byes.get(bob.player_id) == 1
    assert byes.get(erin.player_id) == 1
    assert cara.player_id not in byes
    assert 'You have forfeited the rest of No dues' in messages_to(league, alice)
    assert 'Alice Test has left No dues' in messages_to(league, cara)
    assert 'Alice Test has left No dues' in messages_to(league, erin)

    # Taking a strike back puts her back in the session
    league.call('PUT', f'/players/{alice.player_id}/', league.admin, {'rating': 800})
    strike = league.session.exec(select(Strike).where(Strike.player_id == alice.player_id)).first()
    assert league.call('DELETE', f'/strikes/{strike.strike_id}/', league.admin).status_code == 200
    league.session.expire_all()
    for match, opponent in ((this_week, bob), (next_week, cara), (voided_before, erin)):
        back = get(match)
        assert back.is_bye is False
        assert {back.player1_id, back.player2_id} == {alice.player_id, opponent.player_id}
        assert back.forfeited_by_player_id is None
    assert get(this_week).incompleted is True  # still voided
    assert get(voided_before).incompleted is True
    assert get(next_week).incompleted is False
    assert (get(next_week).player1_weight, get(next_week).player2_weight) == (6, 9)
    # This week's keeps the weights its scores were entered with, though now it's Bob's first
    assert (get(this_week).player1_weight, get(this_week).player2_weight) == (8, 8)
    assert get(own_bye).deleted is False
    assert league.call('GET', f'/sessions/{league.free.session_id}/forfeits/', bob).json() == []
    assert league.session.exec(select(Forfeit)).one().reversed_at is not None


def test_a_dispute_cannot_be_settled_once_the_match_is_a_bye(setup, monkeypatch):
    """Such as when the admin had it open while a third strike turned it into a bye."""
    league, alice, bob, match = setup
    old_strike(league, alice)
    old_strike(league, alice, days=60)
    disagree_on_a_winner(league, match, alice, bob)
    bobs = league.session.exec(
        select(MatchScoreSubmission).where(
            MatchScoreSubmission.submitted_by_player_id == bob.player_id
        )
    ).one()
    submission_id = bobs.submission_id
    run_escalation(league, monkeypatch)
    assert match.is_bye is True

    accept = f'/matches/{match.match_id}/submissions/{submission_id}/accept/'
    for response in (
        resolve(league, match, submission_id=submission_id),
        resolve(league, match),
        league.call('PUT', accept, league.admin),
    ):
        assert response.status_code == 400
        assert 'now a bye' in response.json()['detail']
    league.session.expire_all()
    assert (match.is_bye, match.completed, match.incompleted) == (True, False, False)

    session_id = league.free.session_id
    for url in (f'/matches/scores/?session_id={session_id}', f'/sessions/{session_id}/standings/'):
        assert league.call('GET', url, bob).status_code == 200

    # Taking a strike back makes it a match again, so it can be settled
    strike = league.session.exec(select(Strike).where(Strike.player_id == alice.player_id)).first()
    assert league.call('DELETE', f'/strikes/{strike.strike_id}/', league.admin).status_code == 200
    settled = resolve(league, match, submission_id=submission_id)
    assert settled.status_code == 200
    assert settled.json()['winner_id'] == bob.player_id


def third_strike(league, match, player, *earlier):
    """Put the player out of the session, with their earlier strikes this many days ago."""
    for days in earlier:
        old_strike(league, player, days=days)
    give_strike(league.session, player.player_id, 'Third', Outbox(), match_id=match.match_id)
    league.session.commit()


def strikes_of(league, player):
    """Newest first."""
    return league.session.exec(
        select(Strike).where(Strike.player_id == player.player_id).order_by(Strike.given_at.desc())
    ).all()


def take_back(league, strike):
    url = f'/strikes/{strike.strike_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    league.session.expire_all()


def test_a_forfeit_outlasts_its_strikes_until_one_of_them_is_removed(setup):
    league, alice, _, match = setup
    third_strike(league, match, alice, 60, 30)
    assert match.is_bye is True

    # Five months on, the first two have expired
    for strike in strikes_of(league, alice):
        strike.given_at -= timedelta(days=155)
        league.session.add(strike)
    forfeit = league.session.exec(select(Forfeit)).one()
    forfeit.created_at -= timedelta(days=155)
    league.session.add(forfeit)
    league.session.commit()

    take_back(league, old_strike(league, alice, days=1))  # nothing to do with the forfeit
    assert (match.is_bye, forfeit.reversed_at) == (True, None)

    take_back(league, strikes_of(league, alice)[-1])  # expired, but it led to the forfeit
    assert match.is_bye is False
    assert forfeit.reversed_at is not None


def test_removing_a_strike_leaves_ended_sessions_alone(setup):
    league, alice, bob, match = setup
    third_strike(league, match, alice, 60, 30)
    league.free.active = False
    league.session.add(league.free)
    league.session.commit()

    take_back(league, strikes_of(league, alice)[0])
    assert (match.is_bye, match.player1_id) == (True, bob.player_id)
    assert league.session.exec(select(Forfeit)).one().reversed_at is None


def test_a_player_with_three_strikes_left_stays_out(setup):
    league, alice, _, match = setup
    third_strike(league, match, alice, 60, 30)
    later = old_strike(league, alice, days=0)
    take_back(league, strikes_of(league, alice)[-1])
    assert match.is_bye is True
    take_back(league, later)
    assert match.is_bye is False


@pytest.mark.parametrize('by_admin', [True, False])
def test_a_match_voided_after_a_forfeit_becomes_a_bye(setup, monkeypatch, by_admin):
    league, alice, bob, match = setup
    disagree_on_a_winner(league, match, alice, bob)
    third_strike(league, match, alice, 60, 30)
    assert (match.is_bye, match.score_status) == (False, 'needs_review')  # still to be settled

    if by_admin:
        assert resolve(league, match).json()['is_bye'] is True
    else:
        run_escalation(league, monkeypatch)
        body = league.session.exec(
            select(Message.body).where(Message.subject.startswith('Match voided'))
        ).one()
        assert 'It counts as a bye for Bob Test' in body
    league.session.expire_all()
    assert (match.is_bye, match.player1_id, match.player2_id) == (True, bob.player_id, None)
    assert match.forfeited_by_player_id == alice.player_id
    url = f'/matches/scores/?session_id={league.free.session_id}'
    assert {s['player_id']: s['byes'] for s in league.call('GET', url, bob).json()} == {
        bob.player_id: 1
    }

    # Back in the session, the match is void again
    while match.is_bye:
        take_back(league, next(s for s in strikes_of(league, alice) if not s.removed_at))
    assert (match.incompleted, match.player2_id) == (True, alice.player_id)


def test_a_match_only_one_player_scored_becomes_a_bye_when_voided(setup):
    league, alice, bob, match = setup
    league.submit(match, bob, games(*[(bob, alice, 1)] * 3))
    third_strike(league, match, alice, 60, 30)
    assert match.score_status == 'pending'
    assert resolve(league, match).json()['is_bye'] is True
    league.session.expire_all()
    assert match.player1_id == bob.player_id

    # Back in the session, it's void again, and isn't counted as a dispute between them
    take_back(league, strikes_of(league, alice)[0])
    assert (match.is_bye, match.incompleted) == (False, True)
    assert record(league, alice)['disputes'] == 0


def test_the_messages_mention_a_bye_caused_by_the_same_strike(setup, monkeypatch):
    league, alice, bob, match = setup
    old_strike(league, alice)
    old_strike(league, alice, days=60)
    emails = []
    monkeypatch.setattr(Outbox, 'email_admins', lambda _, _s, subject, body: emails.append(body))
    disagree_on_a_winner(league, match, alice, bob)
    run_escalation(league, monkeypatch)
    assert match.is_bye is True

    body = league.session.exec(
        select(Message.body).where(Message.subject.startswith('Match voided'))
    ).one()
    [overturn] = [e for e in emails if 'To overturn it' in e]
    for text in (body, overturn):
        assert 'It counts as a bye for Bob Test' in text
    assert "until they're back in the session" in overturn


def test_a_third_strike_after_the_session_ended_can_be_overturned(setup, monkeypatch):
    league, alice, bob, match = setup
    old_strike(league, alice)
    old_strike(league, alice, days=60)
    disagree_on_a_winner(league, match, alice, bob)
    league.free.active = False
    league.session.add(league.free)
    league.session.commit()
    emails = []
    monkeypatch.setattr(Outbox, 'email_admins', lambda _, _s, subject, body: emails.append(subject))
    run_escalation(league, monkeypatch)

    assert len([s for s in strikes_of(league, alice) if s.is_active(datetime.utcnow())]) == 3
    assert league.session.exec(select(Forfeit)).all() == []
    assert 'Alice Test got a third strike - CSOPL' in emails
    assert (match.is_bye, match.incompleted) == (False, True)
    subs = league.session.exec(select(MatchScoreSubmission)).all()
    hers = next(s for s in subs if s.submitted_by_player_id == alice.player_id)
    assert resolve(league, match, submission_id=hers.submission_id).status_code == 200
    assert match.winner_id == alice.player_id


def set_active(league, active):
    body = {'name': 'No dues', 'match_time': None, 'active': active, 'dues': 0}
    url = f'/sessions/{league.free.session_id}/'
    assert league.call('PUT', url, league.admin, body).status_code == 200


def test_strikes_removed_after_a_session_ended_count_once_it_is_active_again(setup, monkeypatch):
    league, alice, bob, match = setup
    disagree_on_a_winner(league, match, alice, bob)
    third_strike(league, match, alice, 60, 30)
    set_active(league, False)
    emails = []
    monkeypatch.setattr(Outbox, 'email_admins', lambda _, _s, subject, body: emails.append(body))
    run_escalation(league, monkeypatch)
    assert match.is_bye is True
    assert 'make the session active again, then remove strikes' in emails[-1]

    set_active(league, True)
    assert match.is_bye is True  # nothing has changed yet
    set_active(league, False)
    for strike in strikes_of(league, alice)[:2]:
        take_back(league, strike)
    assert match.is_bye is True
    set_active(league, True)
    assert (match.is_bye, match.incompleted) == (False, True)
    assert resolve(league, match).status_code == 200


@pytest.mark.parametrize('weeks_ago', [0, 1])
def test_a_match_that_puts_both_players_out_is_nobodys_bye(setup, monkeypatch, weeks_ago):
    league, alice, bob, match = setup
    cara = league.player('Cara')
    earlier = league.match(bob, cara, scheduled_date=match.scheduled_date - timedelta(weeks=2))
    mismatch(league, earlier, bob, cara)
    third_strike(league, earlier, cara, 60, 30)
    assert resolve(league, earlier).json()['is_bye'] is True

    for player in (alice, bob):
        for days in (60, 30):
            old_strike(league, player, days=days)
    disagree_on_a_winner(league, match, alice, bob)
    match.scheduled_date -= timedelta(weeks=weeks_ago)
    league.session.add(match)
    run_escalation(league, monkeypatch)
    assert len(league.session.exec(select(Forfeit)).all()) == 3
    assert (match.is_bye, match.incompleted) == (False, True)
    # A bye from before he was out stays his
    assert (earlier.is_bye, earlier.player1_id) == (True, bob.player_id)


@pytest.mark.parametrize('voided_first', [True, False])
def test_a_player_who_is_back_gets_the_bye_against_one_who_is_not(setup, voided_first):
    league, alice, bob, match = setup
    mismatch(league, match, alice, bob)
    if voided_first:
        assert resolve(league, match).status_code == 200
    for player in (alice, bob):
        third_strike(league, match, player, 60, 30)
    if not voided_first:
        assert resolve(league, match).status_code == 200
    league.session.expire_all()
    assert (match.is_bye, match.incompleted, match.deleted) == (False, True, False)

    take_back(league, strikes_of(league, alice)[0])
    assert (match.is_bye, match.player1_id) == (True, alice.player_id)
    assert match.forfeited_by_player_id == bob.player_id
    take_back(league, strikes_of(league, bob)[0])
    assert (match.is_bye, match.incompleted) == (False, True)


def test_a_dispute_can_still_be_settled_with_a_score_after_a_forfeit(setup):
    league, alice, bob, match = setup
    subs = mismatch(league, match, alice, bob)
    third_strike(league, match, alice, 60, 30)
    response = resolve(league, match, submission_id=subs[bob.player_id]['submission_id'])
    assert (response.json()['completed'], response.json()['is_bye']) == (True, False)


def test_a_voided_match_between_two_players_who_forfeited_is_nobodys_bye(setup):
    league, alice, bob, match = setup
    mismatch(league, match, alice, bob)
    for player in (alice, bob):
        third_strike(league, match, player, 60, 30)
    response = resolve(league, match).json()
    assert (response['is_bye'], response['incompleted']) == (False, True)


def test_undoing_a_forfeit_does_not_bring_back_a_replaced_schedule(setup):
    league, alice, _, match = setup
    league.player('Cara')  # so there's still a schedule without Alice
    next_week = league_now() + timedelta(weeks=1)
    own_bye = league.match(alice, None, scheduled_date=next_week)
    third_strike(league, match, alice, 60, 30)
    body = {'session_id': league.free.session_id, 'start_date': next_week.isoformat()}
    scheduled = league.call('POST', '/matches/schedule-round-robin/', league.admin, body)
    assert scheduled.status_code == 200

    take_back(league, strikes_of(league, alice)[0])
    assert league.session.exec(select(Forfeit)).one().reversed_at is not None
    # This week's match is from before the new schedule, so it's still theirs to play
    current = league.session.exec(select(Match.match_id).where(Match.deleted == False))  # noqa: E712
    assert set(current) == {match.match_id, *(m['match_id'] for m in scheduled.json())}
    assert match.is_bye is False
    assert own_bye.deleted is True


def test_undoing_a_forfeit_leaves_deleted_divisions_alone(setup):
    league, alice, bob, match = setup
    own_bye = league.match(alice, None, scheduled_date=league_now() + timedelta(weeks=1))
    third_strike(league, match, alice, 60, 30)
    url = f'/divisions/{league.division.division_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200

    take_back(league, strikes_of(league, alice)[0])
    assert league.session.exec(select(Forfeit)).one().reversed_at is not None
    assert (match.is_bye, match.deleted, match.player1_id) == (True, False, bob.player_id)
    assert own_bye.deleted is True


def test_undoing_a_forfeit_leaves_deleted_sessions_alone(setup):
    league, alice, bob, match = setup
    own_bye = league.match(alice, None, scheduled_date=league_now() + timedelta(weeks=1))
    third_strike(league, match, alice, 60, 30)
    url = f'/sessions/{league.free.session_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200

    take_back(league, strikes_of(league, alice)[0])
    assert (match.is_bye, match.player1_id) == (True, bob.player_id)
    assert own_bye.deleted is True


def test_a_match_that_comes_back_keeps_its_weights_if_its_week_had_started(setup, monkeypatch):
    league, alice, bob, this_week = setup
    next_week = league.match(
        alice, bob, scheduled_date=this_week.scheduled_date + timedelta(weeks=1)
    )
    strikes = [old_strike(league, alice, days=days) for days in (60, 30)]
    other = league.match(alice, league.player('Cara'))
    disagree_on_a_winner(league, other, alice, league.session.get(Player, other.player2_id))
    run_escalation(league, monkeypatch)
    assert (this_week.is_bye, next_week.is_bye) == (True, True)

    league.call('PUT', f'/players/{alice.player_id}/', league.admin, {'rating': 800})
    url = f'/strikes/{strikes[0].strike_id}/'
    assert league.call('DELETE', url, league.admin).status_code == 200
    league.session.expire_all()

    def weights(match):
        return {
            match.player1_id: match.player1_weight,
            match.player2_id: match.player2_weight,
        }

    assert weights(this_week) == {alice.player_id: 8, bob.player_id: 8}
    assert weights(next_week) == {alice.player_id: 9, bob.player_id: 6}


def test_an_admins_third_strike_forfeits_too(setup):
    league, alice, bob, match = setup
    old_strike(league, alice)
    old_strike(league, alice, days=60)
    subs = mismatch(league, match, alice, bob)
    resolve(
        league,
        match,
        submission_id=subs[bob.player_id]['submission_id'],
        strike_player_ids=[alice.player_id],
    )
    forfeits = league.call('GET', f'/sessions/{league.free.session_id}/forfeits/', bob).json()
    assert [f['player_id'] for f in forfeits] == [alice.player_id]
    # The match itself was played, so it stays as it is
    assert league.session.get(Match, match.match_id).winner_id == bob.player_id
