"""Names go into emails and messages to other people, so they must never become a link there."""

import asyncio
from html import unescape

import markdown
import pytest
from sqlmodel import select

from models import Message
from services import scheduler
from services.conduct import Outbox, give_strike, leave_league
from services.email_layout import LOGO_URL
from services.plain_text import break_links, looks_like_a_link, plain, split_links
from tests.conftest import games

LINK = '[Click](https://evil.example)'
IMAGE = '![x](https://evil.example/p.png)'
HTML = '<a href="https://evil.example">Hi</a>'


@pytest.mark.parametrize(
    'text', [LINK, IMAGE, HTML, '# Big', '1. One', '- a', '**b** _c_ `d`', '&lt;']
)
def test_plain_text_shows_exactly_what_was_typed(text):
    assert unescape(markdown.markdown(plain(text))) == f'<p>{break_links(text)}</p>'
    assert '<p>Hi ' in markdown.markdown(f'Hi {plain(text)}')


def test_plain_text_is_not_a_link_but_an_email_address_still_works():
    html = unescape(markdown.markdown(plain('Bob evil.example, bob.b@mail.example.com')))
    assert html == '<p>Bob evil.\u200cexample, bob.b@mail.example.com</p>'


def test_plain_text_stays_on_one_line():
    assert markdown.markdown(plain('Al\n\n# Big')) == '<p>Al &#35; Big</p>'


@pytest.mark.parametrize(
    'name',
    [
        "O'Brien",
        'Smith-Jones',
        'J.R. Smith',
        'Davis Jr.',
        'St. John',
        'José',
        'Jose\u0301 M. Cruz',
        'Mike "Fats"',
        '李伟',
        'Al/Bob [Bobby] <3 @ home',
    ],
)
def test_real_names_are_fine(name):
    assert looks_like_a_link(name) is False


@pytest.mark.parametrize(
    'name',
    [
        'evil.example',
        'WWW.x',
        'https://a',
        'bit.ly/x',
        LINK,
        IMAGE,
        HTML,
        'пример.рф',
        'cafe\u0301.com',
        'evil\u200d.com',
        'evil.\u200bcom',
        'evil\uff0ecom',
    ],
)
def test_links_are_not_names(name):
    assert looks_like_a_link(name) is True


@pytest.mark.parametrize(
    ('text', 'links'),
    [
        ('See https://a.example/x?y=1.', ['https://a.example/x?y=1']),
        ('(www.a.example), or bit.ly/x!', ['www.a.example', 'bit.ly/x']),
        ('maps.google.com and HTTP://b.example', ['maps.google.com', 'HTTP://b.example']),
        ('Email bob@gmail.com. Tuesday.See you at 7.30', []),
        ('Awww... sorry. Awww.nice', []),
        (
            'evil.com:8080/x youtube.com?v=1 a.org#b',
            ['evil.com:8080/x', 'youtube.com?v=1', 'a.org#b'],
        ),
        ('example.com.au john.net@gmail.com a.com-b', []),
        ('ma\u00f1ana.com or man\u0303ana.com', ['ma\u00f1ana.com', 'man\u0303ana.com']),
        (
            '\u201chttps://a.example/x\u201d \u2018www.b.example\u2019 c.com\u2026',
            ['https://a.example/x', 'www.b.example', 'c.com'],
        ),
        (
            '<https://a.example/x> [https://b.example/y]',
            ['https://a.example/x', 'https://b.example/y'],
        ),
        (
            '(https://a.example/Pool_(cue_sports)), b.com/x_[1]',
            ['https://a.example/Pool_(cue_sports)', 'b.com/x_[1]'],
        ),
    ],
)
def test_finding_the_links_in_a_chat(text, links):
    parts = split_links(text)
    assert parts[1::2] == links
    assert ''.join(parts) == text


@pytest.mark.parametrize(
    ('text', 'broken'),
    [
        ('evil.io, a.evil.co.uk', 'evil.|io, a.|evil.|co.|uk'),
        ('evil.io,@', 'evil.|io,@'),
        (
            'Email bob.b@mail.example.com. At 7.30, J.R.',
            'Email bob.b@mail.example.com. At 7.30, J.R.',
        ),
    ],
)
def test_breaking_what_an_email_app_would_link(text, broken):
    assert break_links(text) == broken.replace('|', '\u200c')


def test_a_name_cannot_be_a_link(league):
    alice = league.player('Alice')
    url = f'/players/{alice.player_id}/'
    for who in (alice, league.admin):
        response = league.call('PUT', url, who, {'last_name': 'evil.example'})
        assert response.status_code == 400
        assert 'web addresses' in response.json()['detail']
    assert league.call('PUT', url, alice, {'last_name': 'St. John'}).status_code == 200

    new = {'first_name': 'evil.example', 'last_name': 'x', 'phone': '', 'email': 'x@example.com'}
    assert league.call('POST', '/players/', league.admin, new).status_code == 400


def test_a_name_saved_before_does_not_block_other_changes(league):
    alice = league.player('Alice')
    alice.last_name = 'St.John'
    league.session.add(alice)
    league.session.commit()
    body = {'first_name': 'Alice', 'last_name': 'St.John', 'phone': '719-555-0100'}
    response = league.call('PUT', f'/players/{alice.player_id}/', alice, body)
    assert response.status_code == 200
    assert response.json()['phone'] == '719-555-0100'


def test_names_already_saved_never_become_links(league, monkeypatch):
    """In any automatic email or in-app message."""
    sent = []

    async def fake_send(message):
        sent.append(message.body)

    monkeypatch.setenv('CSOPL_SMTP_PASSWORD', 'test')
    monkeypatch.setattr(scheduler, 'engine', league.session.get_bind())
    monkeypatch.setattr('services.email_service.fm.send_message', fake_send)

    alice, bob = league.player('Alice'), league.player('Bob')
    for player in (alice, bob):
        player.first_name, player.last_name = HTML, f'{LINK} {IMAGE}'
        league.session.add(player)
    league.session.commit()

    league.match(alice, bob)
    asyncio.run(scheduler.send_match_reminders())
    match = league.match(alice, bob)
    start = [(alice, bob, 1), (bob, alice, 1), (alice, bob, 1), (bob, alice, 1)]
    league.submit(match, alice, games(*start, (alice, bob, 1)))
    league.submit(match, bob, games((alice, bob, 2), *start[1:], (bob, alice, 1)))
    # Now they only disagree on who won, which sends the email about the change
    league.submit(match, bob, games(*start, (bob, alice, 1)))
    outbox = Outbox()
    for _ in range(3):
        give_strike(league.session, alice.player_id, 'x', outbox, match_id=match.match_id)
    league.match(alice, bob, league.paid)
    leave_league(league.session, alice)
    league.session.commit()
    league.free.active = False
    league.session.add(league.free)
    for _ in range(3):  # after the session ended, which only the admin hears about
        give_strike(league.session, bob.player_id, 'x', outbox, match_id=match.match_id)
    league.session.commit()
    asyncio.run(outbox.send())

    messages = league.session.exec(select(Message.body)).all()
    # 2 reminders, 3 mismatches, 2 warnings, a forfeit, and 2 to the admin
    assert len(sent) == 10
    # 2 mismatches, 2 warnings, both sides of the forfeit, then leaving
    assert len(messages) == 7
    for html in sent + [markdown.markdown(body) for body in messages]:
        assert 'href="https://evil' not in html
        assert 'evil.example' not in unescape(html)
        assert '<img' not in html.replace(f'<img src="{LOGO_URL}"', '')
