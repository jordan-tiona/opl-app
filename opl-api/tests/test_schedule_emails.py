"""Players can be emailed their matches when a session is scheduled."""

import re
from datetime import timedelta

import pytest

from models import Division, DivisionPlayer, SessionDivision
from services.scoring import league_now
from tests.conftest import games


@pytest.fixture
def outbox(monkeypatch):
    """Collects emails as {address: message} instead of sending them."""
    sent = {}

    async def fake_send(message):
        address = getattr(message.recipients[0], 'email', message.recipients[0])
        assert address not in sent
        sent[address] = message

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)
    return sent


@pytest.fixture
def weekly(league):
    """Matches can be played any day of the week."""
    league.division.day_of_week = None
    league.session.add(league.division)
    league.session.commit()
    return league


def schedule(league, send_email=True, weeks=3, start='2030-01-07T00:00:00', **body):
    session_id = league.free.session_id
    payload = {'session_id': session_id, 'start_date': start, 'weeks': weeks, **body}
    payload['send_email'] = send_email
    response = league.call('POST', '/matches/schedule-round-robin/', league.admin, payload)
    assert response.status_code == 200
    return response.json()


def rows(message):
    """The email's table as (week, dates, opponent)."""
    found = re.findall(r'>(Week \d+)</div><div[^>]*>([^<]*)</div></td><td[^>]*>([^<]*)<', message.body)
    assert found
    return found


def test_each_player_gets_their_own_matches(weekly, outbox):
    players = [weekly.player(name) for name in ('Alice', 'Bob', 'Cara')]
    matches = schedule(weekly)
    assert outbox.keys() == {p.email for p in players}

    names = {p.player_id: f'{p.first_name} Test' for p in players}
    dates = {
        '2030-01-07': ('Week 1', 'Jan 7 – Jan 13'),
        '2030-01-14': ('Week 2', 'Jan 14 – Jan 20'),
        '2030-01-21': ('Week 3', 'Jan 21 – Jan 27'),
    }
    for player in players:
        expected = []
        for m in sorted(matches, key=lambda m: m['scheduled_date']):
            ids = [m['player1_id'], m['player2_id']]
            if player.player_id in ids:
                ids.remove(player.player_id)
                expected.append((*dates[m['scheduled_date'][:10]], names.get(ids[0], 'Bye')))
        message = outbox[player.email]
        assert rows(message) == expected
        assert message.subject == 'Your schedule for No dues - CSOPL'
        assert 'You have 2 matches and 1 bye.' in message.body
        assert 'any day that week' in message.body
        assert '/unsubscribe?token=' in message.body


def test_nothing_is_sent_unless_asked(weekly, outbox):
    weekly.player('Alice'), weekly.player('Bob')
    schedule(weekly, send_email=False)
    assert outbox == {}


def test_who_can_be_emailed(weekly, outbox, monkeypatch):
    alice, bob, cara, dan = (weekly.player(n) for n in ('Alice', 'Bob', 'Cara', 'Dan'))
    bob.email_notifications = False
    cara.email = ''
    weekly.session.add_all([bob, cara])
    weekly.session.commit()

    def previewed():
        url = f'/matches/schedule-round-robin/preview/?session_id={weekly.free.session_id}'
        response = weekly.call('GET', f'{url}&start_date=2030-01-07T00:00:00', weekly.admin)
        return response.json()['emails']

    assert previewed() == 2
    schedule(weekly)
    assert outbox.keys() == {alice.email, dan.email}

    outbox.clear()
    monkeypatch.setenv('DEMO_MODE', 'true')
    assert previewed() == 0


def test_a_division_with_a_set_day_shows_it(league, outbox):
    league.player('Alice'), league.player('Bob')
    league.free.match_time = '19:00'
    league.session.add(league.free)
    league.session.commit()
    schedule(league, weeks=1)
    message = outbox['alice@example.com']
    assert rows(message) == [('Week 1', 'Tue, Jan 8 at 19:00', 'Bob Test')]
    assert 'any day that week' not in message.body


def test_a_new_schedule_mid_session_keeps_this_weeks_match(weekly, outbox):
    alice, bob = weekly.player('Alice'), weekly.player('Bob')
    now, week = league_now(), timedelta(weeks=1)
    played = weekly.match(alice, bob, is_weekly=True, scheduled_date=now - week)
    weekly.admin_score(played, games(*[(alice, bob, 1)] * 3))
    weekly.match(alice, bob, is_weekly=True)
    weekly.match(alice, bob, is_weekly=True, scheduled_date=now + week)

    weekly.player('Cara')
    schedule(weekly, start=(now + week).isoformat(), weeks=3)
    message = outbox[alice.email]
    # Not the one that's been played, but the weeks still count from it
    assert [r[0] for r in rows(message)] == ['Week 2', 'Week 3', 'Week 4', 'Week 5']
    assert 'replaces the one you had' in message.body
    # New to the session
    assert 'replaces the one you had' not in outbox['cara@example.com'].body


def test_a_player_in_two_divisions_gets_one_email_that_tells_them_apart(weekly, outbox):
    alice, bob, cara = (weekly.player(name) for name in ('Alice', 'Bob', 'Cara'))
    other = weekly._save(Division(name='Other'))
    weekly._save(SessionDivision(session_id=weekly.free.session_id, division_id=other.division_id))
    for player in (alice, cara):
        weekly._save(DivisionPlayer(division_id=other.division_id, player_id=player.player_id))
    schedule(weekly, weeks=1)
    week = 'Jan 7 – Jan 13'
    assert ('Week 1', f'{week}, Other', 'Cara Test') in rows(outbox[alice.email])
    assert {dates for _, dates, _ in rows(outbox[alice.email])} == {
        f'{week}, Other',
        f'{week}, Tuesday',
    }
    assert [dates for _, dates, _ in rows(outbox[bob.email])] == [week]


def test_names_cannot_become_links(weekly, outbox):
    alice, bob = weekly.player('Alice'), weekly.player('Bob')
    bob.last_name = '<a href="https://evil.example">x</a>'
    weekly.session.add(bob)
    weekly.session.commit()
    schedule(weekly, weeks=1)
    assert 'evil.example' not in outbox[alice.email].body
    assert 'href="https://evil' not in outbox[alice.email].body


@pytest.mark.parametrize('scored_by', [1, 2])
def test_a_match_with_a_score_is_not_left_to_play(weekly, outbox, scored_by):
    alice, bob = weekly.player('Alice'), weekly.player('Bob')
    now, week = league_now(), timedelta(weeks=1)
    match = weekly.match(alice, bob, weekly.paid, is_weekly=True)
    for player in (alice, bob)[:scored_by]:
        weekly.submit(match, player, games(*[(alice, bob, 1)] * 3))
    weekly.session.refresh(match)
    # Both agree, but the dues aren't paid yet
    assert match.completed is False

    schedule(weekly, session_id=weekly.paid.session_id, start=(now + week).isoformat(), weeks=2)
    message = outbox[alice.email]
    assert [r[0] for r in rows(message)] == ['Week 2', 'Week 3']
    assert 'You have 2 matches.' in message.body
