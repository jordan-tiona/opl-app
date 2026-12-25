from collections import Counter
from datetime import datetime, timedelta
from urllib.parse import urlencode

import pytest
from sqlalchemy import text
from sqlmodel import select

from models import (
    BuyIn,
    Division,
    DivisionPlayer,
    Forfeit,
    Match,
    Message,
    MessageRecipient,
    SessionDivision,
)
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


def preview(league, who=None, **params):
    params = {'session_id': league.free.session_id, 'start_date': '2026-03-05T00:00:00', **params}
    url = f'/matches/schedule-round-robin/preview/?{urlencode(params)}'
    return league.call('GET', url, who or league.admin)


def matchups(matches):
    keys = ('division_id', 'player1_id', 'player2_id', 'scheduled_date', 'is_bye')
    return [tuple(m[k] for k in keys) for m in matches]


def test_a_preview_saves_nothing_and_is_what_gets_scheduled(league):
    for name in ('Alice', 'Bob', 'Cara', 'Dan', 'Eve'):
        league.player(name)
    old = schedule(league, weeks=3).json()

    # Past the first full cycle, so the random rematches count too
    seen = preview(league, weeks=8, race=5).json()
    assert seen['replaced'] == len(old)
    current = select(Match.match_id).where(Match.deleted == False)  # noqa: E712
    assert set(league.session.exec(current)) == {m['match_id'] for m in old}

    chosen = {'seed': seen['seed'], 'fingerprint': seen['fingerprint']}
    saved = schedule(league, weeks=8, race=5, **chosen)
    assert saved.status_code == 200
    assert matchups(saved.json()) == matchups(seen['matches'])
    assert len(league.session.exec(current).all()) == len(seen['matches'])


def test_each_preview_is_shuffled_again(league):
    for i in range(8):
        league.player(f'Player{i}')
    assert len({str(matchups(preview(league).json()['matches'])) for _ in range(5)}) > 1


@pytest.mark.parametrize('change', ['player', 'matches', 'weeks'])
def test_a_preview_that_is_out_of_date_is_not_scheduled(league, change):
    for name in ('Alice', 'Bob', 'Cara', 'Dan'):
        league.player(name)
    seen = preview(league, weeks=4).json()
    if change == 'player':
        league.player('Eve')
    if change == 'matches':
        schedule(league, weeks=2)
    before = league.session.exec(select(Match.match_id).where(Match.deleted == False)).all()  # noqa: E712

    chosen = {'seed': seen['seed'], 'fingerprint': seen['fingerprint']}
    response = schedule(league, weeks=5 if change == 'weeks' else 4, **chosen)
    assert response.status_code == 409
    after = league.session.exec(select(Match.match_id).where(Match.deleted == False)).all()  # noqa: E712
    assert after == before


def test_a_new_rating_does_not_put_a_preview_out_of_date(league):
    alice, _ = league.player('Alice'), league.player('Bob')
    seen = preview(league, weeks=1).json()
    alice.rating = 900
    league.session.add(alice)
    league.session.commit()
    chosen = {'seed': seen['seed'], 'fingerprint': seen['fingerprint']}
    [match] = schedule(league, weeks=1, **chosen).json()
    assert 900 in (match['player1_rating'], match['player2_rating'])


def test_a_preview_has_the_same_problems_as_scheduling(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    league.submit(match, alice, games(*[(alice, bob, 1)] * 3))
    assert preview(league).status_code == 409
    assert preview(league, session_id=999).status_code == 404
    assert preview(league, weeks=0).status_code == 422
    assert preview(league, who=alice).status_code == 403


def test_undoing_a_forfeit_does_not_bring_back_the_old_schedule(league):
    alice, bob, _ = (league.player(name) for name in ('Alice', 'Bob', 'Cara'))
    next_week = (league_now() + timedelta(weeks=1)).isoformat()
    schedule(league, start_date=next_week, weeks=3)
    forfeit_session(league.session, alice, league.free.session_id, None, Outbox())
    league.session.commit()

    new = {m['match_id'] for m in schedule(league, start_date=next_week, weeks=3).json()}
    # Without this, Bob's old match against Alice stays deleted either way
    league.call('DELETE', f'/players/{bob.player_id}/', league.admin)
    reverse_forfeit(league.session, league.session.exec(select(Forfeit)).one())
    league.session.commit()
    current = league.session.exec(select(Match.match_id).where(Match.deleted == False)).all()  # noqa: E712
    assert set(current) <= new


def test_a_preview_names_everyone_and_every_division(league):
    for name in ('Alice', 'Bob', 'Cara'):
        league.player(name)
    empty = league._save(Division(name='Empty'))
    league._save(SessionDivision(session_id=league.free.session_id, division_id=empty.division_id))
    seen = preview(league, weeks=1).json()
    assert [d['name'] for d in seen['divisions']] == ['Tuesday', 'Empty']
    names = {(m['player1_name'], m['player2_name']) for m in seen['matches']}
    assert {n for pair in names for n in pair} == {'Alice Test', 'Bob Test', 'Cara Test', None}


def test_a_preview_counts_weeks_from_the_sessions_first_match(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    now, week = league_now(), timedelta(weeks=1)

    def weeks_shown(**params):
        return [m['week'] for m in preview(league, weeks=2, **params).json()['matches']]

    # Nothing else is left once these are replaced
    league.match(alice, bob, scheduled_date=now + week)
    assert weeks_shown(start_date=(now + 3 * week).isoformat()) == [1, 2]

    played = league.match(alice, bob, scheduled_date=now - 4 * week)
    league.admin_score(played, games(*[(alice, bob, 1)] * 3))
    assert weeks_shown(start_date=(now + week).isoformat()) == [6, 7]


def underway_session(league, names=('Alice', 'Bob', 'Cara', 'Dan')):
    """Alice beat Bob last week, so the session is underway."""
    players = [league.player(name) for name in names]
    alice, bob = players[:2]
    last_week = league_now() - timedelta(weeks=1)
    played = league.match(alice, bob, scheduled_date=last_week)
    league.admin_score(played, games(*[(alice, bob, 1)] * 3))
    return players


def test_weeks_before_a_later_start_keep_their_matches(league):
    alice, bob, cara, dan = underway_session(league)
    now, week = league_now(), timedelta(weeks=1)
    next_week = league.match(alice, cara, scheduled_date=now + week)
    replaced = league.match(alice, dan, scheduled_date=now + 2 * week)
    # Even with a score or a payment, since nothing happens to it
    league.submit(league.match(bob, dan, scheduled_date=now), bob, games(*[(bob, dan, 1)] * 3))

    start = (now + 2 * week).isoformat()
    assert preview(league, start_date=start, weeks=1).json()['replaced'] == 1
    [*new] = schedule(league, start_date=start, weeks=1).json()
    league.session.expire_all()
    assert (next_week.deleted, replaced.deleted) == (False, True)
    # Alice still has Bob's and Cara's matches, so Dan is the only new opponent for her
    pairs = {frozenset((m['player1_id'], m['player2_id'])) for m in new}
    assert pairs == {
        frozenset((alice.player_id, dan.player_id)),
        frozenset((bob.player_id, cara.player_id)),
    }


def test_new_opponents_come_before_rematches(league):
    alice, bob, cara, dan = underway_session(league)
    now, week = league_now(), timedelta(weeks=1)
    # Never played, so it doesn't count as having met
    league.match(cara, dan, scheduled_date=now - week)
    new = schedule(league, start_date=(now + week).isoformat(), weeks=5).json()
    met = Counter(frozenset((m['player1_id'], m['player2_id'])) for m in new)
    met[frozenset((alice.player_id, bob.player_id))] += 1
    assert set(met.values()) <= {1, 2} and len(met) == 6
    # Two matches a week, and the rematches come after the first two
    first = {frozenset((m['player1_id'], m['player2_id'])) for m in new[:4]}
    assert len(first) == 4 and frozenset((alice.player_id, bob.player_id)) not in first


def test_one_division_can_be_rescheduled_by_itself(league):
    alice, bob, *_ = underway_session(league)
    other = league._save(Division(name='Other'))
    league._save(SessionDivision(session_id=league.free.session_id, division_id=other.division_id))
    start = (league_now() + timedelta(weeks=1)).isoformat()
    in_other = league.match(
        alice, bob, scheduled_date=datetime.fromisoformat(start), division_id=other.division_id
    )
    in_tuesday = league.match(alice, bob, scheduled_date=datetime.fromisoformat(start))

    only = [league.division.division_id]
    seen = preview(league, start_date=start, division_ids=only[0]).json()
    assert ([d['name'] for d in seen['divisions']], seen['replaced']) == (['Tuesday'], 1)
    chosen = {'seed': seen['seed'], 'fingerprint': seen['fingerprint']}
    saved = schedule(league, start_date=start, division_ids=only, **chosen)
    assert saved.status_code == 200
    assert {m['division_id'] for m in saved.json()} == set(only)
    league.session.expire_all()
    assert (in_other.deleted, in_tuesday.deleted) == (False, True)


def test_a_division_that_left_the_session_is_not_scheduled(league):
    league.player('Alice'), league.player('Bob')
    response = schedule(league, division_ids=[league.division.division_id, 999])
    assert response.status_code == 409
    assert league.session.exec(select(Match)).all() == []


# --- Telling players ---


def announcements(league, player):
    return league.session.exec(
        select(Message)
        .join(MessageRecipient, MessageRecipient.message_id == Message.message_id)
        .where(MessageRecipient.player_id == player.player_id)
    ).all()


def test_players_are_told_in_the_app_when_their_schedule_is_replaced(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    start = league_now() + timedelta(weeks=2)
    schedule(league, start_date=start.isoformat(), weeks=2)
    # The first one is no surprise
    assert announcements(league, alice) == []

    schedule(league, start_date=start.isoformat(), weeks=2)
    for player in (alice, bob):
        [message] = announcements(league, player)
        assert message.subject == 'Tuesday has a new schedule'
        monday = start - timedelta(days=start.weekday())
        assert f'the week of {monday:%B} {monday.day}' in message.body


def test_a_preview_tells_nobody(league):
    alice, _ = league.player('Alice'), league.player('Bob')
    start = (league_now() + timedelta(weeks=2)).isoformat()
    schedule(league, start_date=start, weeks=2)
    assert preview(league, start_date=start, weeks=2).json()['replaced'] == 2
    assert announcements(league, alice) == []


def test_only_the_divisions_with_a_new_schedule_are_told(league):
    alice, _ = league.player('Alice'), league.player('Bob')
    other = league._save(Division(name='Thursday', day_of_week=3))
    league._save(
        SessionDivision(session_id=league.free.session_id, division_id=other.division_id)
    )
    cara, dan = league.player('Cara'), league.player('Dan')
    for player in (cara, dan):
        row = league.session.exec(
            select(DivisionPlayer).where(DivisionPlayer.player_id == player.player_id)
        ).one()
        league.session.delete(row)
        league.session.commit()
        league._save(DivisionPlayer(division_id=other.division_id, player_id=player.player_id))
    start = (league_now() + timedelta(weeks=2)).isoformat()
    schedule(league, start_date=start, weeks=2)
    schedule(league, start_date=start, weeks=2, division_ids=[other.division_id])
    assert announcements(league, alice) == []
    assert [m.subject for m in announcements(league, cara)] == ['Thursday has a new schedule']


# --- Players who still need a schedule ---


def unscheduled(league, who=None):
    return league.call('GET', '/sessions/unscheduled/', who or league.admin).json()


def test_a_player_who_joins_late_needs_a_schedule(league):
    league.player('Alice'), league.player('Bob')
    start = (league_now() + timedelta(weeks=1)).isoformat()
    # Before there's a schedule, nobody is missing from it
    assert unscheduled(league) == []
    schedule(league, start_date=start, weeks=3)
    assert unscheduled(league) == []

    league.player('Kim')
    assert unscheduled(league) == [
        {
            'session_id': league.free.session_id,
            'session_name': 'No dues',
            'division_id': league.division.division_id,
            'division_name': 'Tuesday',
            'player_names': ['Kim Test'],
        }
    ]

    # An odd number of players, so some weeks are byes
    schedule(league, start_date=start, weeks=3)
    assert unscheduled(league) == []


def test_a_late_player_counts_once_their_buy_in_is_confirmed(league):
    league.player('Alice'), league.player('Bob')
    session_id = league.paid.session_id
    start = (league_now() + timedelta(weeks=1)).isoformat()
    schedule(league, session_id=session_id, start_date=start, weeks=3)
    kim = league.player('Kim')
    assert unscheduled(league) == []

    buy_in = league._save(
        BuyIn(session_id=session_id, player_id=kim.player_id, amount=20, payment_method='venmo')
    )
    assert unscheduled(league) == []
    buy_in.status = 'confirmed'
    league.session.commit()
    [group] = unscheduled(league)
    assert group['player_names'] == ['Kim Test']


def test_players_who_forfeited_or_left_do_not_need_a_schedule(league):
    league.player('Alice'), league.player('Bob')
    start = (league_now() + timedelta(weeks=1)).isoformat()
    schedule(league, start_date=start, weeks=3)
    out, gone = league.player('Out'), league.player('Gone')
    forfeit_session(league.session, out, league.free.session_id, None, Outbox())
    gone.deleted = True
    league.session.commit()
    assert unscheduled(league) == []


def test_only_an_admin_sees_who_needs_a_schedule(league):
    alice = league.player('Alice')
    assert league.call('GET', '/sessions/unscheduled/', alice).status_code == 403
