import os
from datetime import date, datetime
from html import escape

import markdown
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema, MessageType

from services.email_layout import MUTED, UI_URL, match_card, render_email, schedule_table
from services.email_preferences import EmailKind, create_token
from services.plain_text import break_links, plain, split_links
from services.scoring import LEAGUE_TZ

conf = ConnectionConfig(
    MAIL_USERNAME=os.environ.get('CSOPL_SMTP_USER', 'noreply@csopl.com'),
    MAIL_PASSWORD=os.environ.get('CSOPL_SMTP_PASSWORD', ''),
    MAIL_FROM=os.environ.get('CSOPL_SMTP_USER', 'noreply@csopl.com'),
    MAIL_PORT=int(os.environ.get('CSOPL_SMTP_PORT', '587')),
    MAIL_SERVER=os.environ.get('CSOPL_SMTP_HOST', 'smtp.purelymail.com'),
    MAIL_FROM_NAME='CSOPL',
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True,
)

fm = FastMail(conf)

# The noreply address the emails come from isn't read, so answers to a welcome go here.
SUPPORT_EMAIL = 'support@csopl.com'

# Welcome emails say when the next session starts, until it has.
NEXT_SESSION_START = date(2027, 2, 15)
# When new players should have paid their buy-in by. Change it together with the one above.
BUY_IN_DUE = date(2027, 2, 8)


def player_emails_enabled() -> bool:
    """Whether to send automatic emails to players: never from the demo or an unconfigured setup."""
    demo = os.environ.get('DEMO_MODE', '').lower() == 'true'
    return bool(os.environ.get('CSOPL_SMTP_PASSWORD')) and not demo


async def send_email(to: list[str], subject: str, body: str) -> None:
    """Send an HTML email. Body is markdown that gets rendered to HTML."""
    await send_html_email(to, subject, markdown.markdown(body))


async def send_html_email(
    to: list[str], subject: str, html: str, footer: str = '', reply_to: str | None = None
) -> None:
    """Send each address its own copy, so recipients never see each other's addresses.

    The subject, without the league's name at the end, is also the heading inside the email.
    """
    body = render_email(subject.removesuffix(' - CSOPL'), html, footer)
    error = None
    for address in to:
        message = MessageSchema(
            subject=subject,
            recipients=[address],
            body=body,
            subtype=MessageType.html,
            reply_to=[reply_to] if reply_to else [],
        )
        try:
            await fm.send_message(message)
        except Exception as e:  # one bad address must not stop the rest
            error = e
    if error:
        raise error


async def send_player_email(
    player_email: str, player_id: int, subject: str, html: str, kind: EmailKind, reason: str
) -> None:
    """Email a player, with a link to stop that kind of email."""
    url = f'{UI_URL}/unsubscribe?token={create_token(player_id, kind)}'
    footer = f"""<div style="margin: 0 0 12px">You're receiving this email because {reason}.
<a style="color: {MUTED}" href="{url}">Click here to stop receiving these.</a></div>"""
    await send_html_email([player_email], subject, html, footer)


async def send_welcome(player_email: str, player_name: str) -> None:
    """Tell a new player how to sign in and how the league works."""
    start = NEXT_SESSION_START
    starts = (
        f'The session starts {start:%A, %B} {start.day}. '
        if datetime.now(LEAGUE_TZ).date() < start
        else ''
    )
    due = BUY_IN_DUE
    by = f' by {due:%A, %B} {due.day}' if datetime.now(LEAGUE_TZ).date() <= due else ''
    body = f"""Hi {plain(player_name)},

Thanks for joining the Colorado Springs One-Pocket League! Your account is ready.

### Get set up

1. Go to [csopl.com]({UI_URL}) and tap **Player Sign In**.
2. Choose the Google account you signed up with.
3. Read and agree to the league rules.
4. Pay your $20 buy-in from your home page{by}. It covers your dues for your \
final two matches of the session.

[Go to CSOPL]({UI_URL})

### How it works

- You'll have one match a week, a race to three. Weeks run Monday through Sunday, and you and your \
opponent pick the day, time and place.
- Message your opponent in the app by Wednesday to set it up. The chat opens the week before \
your match. If you agree on a time by text, post it in the chat too.
- If they don't answer or don't show up, tap **Report a No-Show** on your home page by the end \
of the following Monday. If the chat shows you tried, you'll get a bye and they'll get a strike.
- Keep score in the app while you play. One of you sends the score, and the other accepts it.
- Dues are $10 a match, paid by Cash App, Venmo or Zelle after you play. Nearly all of \
it goes into the prize pool. Your buy-in covers your final two matches of the session.

{starts}Your matches will show up in the app once the schedule is set.

There's a guide on [how to use the app]({UI_URL}/help), and the rules and weights are on \
[About CSOPL]({UI_URL}/about).

Questions? Reply to this email or text me at (719) 822-1937.

See you at the table,<br>Jordan
"""
    await send_html_email(
        [player_email], 'Welcome to CSOPL', markdown.markdown(body), reply_to=SUPPORT_EMAIL
    )


async def send_announcement(recipients: list[tuple[str, int]], subject: str, body: str) -> None:
    """Email a message from the admin to each (email, player_id). Body is markdown."""
    error = None
    for email, player_id in recipients:
        try:
            await send_player_email(
                email,
                player_id,
                subject,
                markdown.markdown(body),
                'notifications',
                "you're a player in CSOPL",
            )
        except Exception as e:  # one bad address must not stop the rest
            error = e
    if error:
        raise error


async def send_schedule(
    player_email: str,
    player_id: int,
    player_name: str,
    session_name: str,
    rows: list[tuple[int, str, str | None]],
    any_day: bool,
    is_replacement: bool,
) -> None:
    """Show a player their matches for the session: the week, its dates and the opponent, or None
    for a bye.

    any_day is for matches that can be played any day of their week.
    """
    byes = sum(opponent is None for _, _, opponent in rows)
    matches = len(rows) - byes
    total = f'{matches} match{"" if matches == 1 else "es"}'
    if byes:
        total += f' and {byes} bye{"" if byes == 1 else "s"}'
    news = (
        f'**{plain(session_name)}** has a new schedule, which replaces the one you had. '
        f'You have {total}.'
        if is_replacement
        else f'The schedule for **{plain(session_name)}** is set. You have {total}.'
    )
    table = schedule_table(
        [(week, dates, opponent and plain(opponent)) for week, dates, opponent in rows]
    )
    body = f"""Hi {plain(player_name)},

{news}

{table}

[See Your Matches]({UI_URL}/profile/matches)

{'You can play each match any day that week. ' if any_day else ''}The chat with your opponent opens \
the week before, so you can set it up.

— CSOPL
"""
    await send_player_email(
        player_email,
        player_id,
        f'Your schedule for {session_name} - CSOPL',
        markdown.markdown(body),
        'notifications',
        "you're a player in CSOPL",
    )


async def send_match_reminder(
    player_email: str,
    player_id: int,
    player_name: str,
    opponent_name: str,
    opponent_rating: int,
    weight: int,
    opponent_weight: int,
    when: str,
    match_id: int,
) -> None:
    """Tell a player who they play, the opponent's rating and the weight of the match."""
    body = f"""Hi {plain(player_name)},

You have a match {when}:

{match_card(plain(opponent_name), opponent_rating, weight, opponent_weight)}

[Message Your Opponent]({UI_URL}/messages?match={match_id})

Good luck!

— CSOPL
"""
    await send_player_email(
        player_email,
        player_id,
        'Match Reminder - CSOPL',
        markdown.markdown(body),
        'reminders',
        'you have a match in CSOPL',
    )


async def send_score_mismatch(
    player_email: str,
    player_id: int,
    player_name: str,
    opponent_name: str,
    match_id: int,
    hours_left: int | None = None,
) -> None:
    """Ask a player to check their score, because their opponent's is different.

    With hours_left, the opponent has changed theirs since the first email, and the match would now
    be voided.
    """
    if hours_left is None:
        news = f"""The score you submitted for your match against {plain(opponent_name)} doesn't \
match theirs.

Please check the two scores and resubmit if yours needs fixing. If they still don't match after
24 hours:

- If you only disagree on how many balls were left in one game, the closer score is used.
- If you disagree on who won one game, the match is voided and you both get a strike.
- Anything else goes to the league admin."""
    else:
        time = 'less than an hour' if hours_left < 1 else f'about {hours_left} hour'
        time += 's' if hours_left > 1 else ''
        news = f"""{plain(opponent_name)} changed their score for your match. The only difference \
now is who won one game.

Please check the two scores and resubmit if yours needs fixing. You have {time} left. After that, \
the match is voided and you both get a strike."""

    body = f"""Hi {plain(player_name)},

{news}

[Check the Scores]({UI_URL}/score/{match_id})

— CSOPL
"""
    await send_player_email(
        player_email,
        player_id,
        "Your match scores don't match - CSOPL",
        markdown.markdown(body),
        'notifications',
        'you submitted a score in CSOPL',
    )


async def send_chat_notification(
    player_email: str,
    player_id: int,
    player_name: str,
    sender_name: str,
    messages: list[str],
    week: str,
    match_id: int,
) -> None:
    """Email a player the chat messages they haven't read yet."""
    chat_url = f'{UI_URL}/messages?match={match_id}'
    # Many email apps make web addresses clickable. These go to the chat instead, which warns
    # about other sites before opening them, and break_links covers what the chat doesn't link.
    hidden_link = f'<a href="{chat_url}">link (open the chat to see it)</a>'

    # Built as HTML, not markdown, so nothing a player types can become a link or image.
    quotes = ''.join(
        '<blockquote>'
        + ''.join(
            hidden_link if i % 2 else escape(break_links(part)).replace('\n', '<br>')
            for i, part in enumerate(split_links(text))
        )
        + '</blockquote>'
        for text in messages
    )
    html = f"""<p>Hi {escape(break_links(player_name))},</p>
<p>{escape(break_links(sender_name))} sent you a message about your match the week of {week}:</p>
{quotes}
<p><a href="{chat_url}">Read and Reply</a></p>
<p>Please reply on the site, not to this email.</p>
<p>— CSOPL</p>"""
    await send_player_email(
        player_email,
        player_id,
        f'New message from {sender_name} - CSOPL',
        html,
        'notifications',
        'another player messaged you in CSOPL',
    )
