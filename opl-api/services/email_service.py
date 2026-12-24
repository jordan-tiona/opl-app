import os
from html import escape

import markdown
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema, MessageType

from services.email_preferences import EmailKind, create_token
from services.plain_text import break_links, plain, split_links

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


# Where the links in emails point.
UI_URL = os.environ.get('UI_URL', 'https://www.csopl.com').rstrip('/')


def player_emails_enabled() -> bool:
    """Whether to send automatic emails to players: never from the demo or an unconfigured setup."""
    demo = os.environ.get('DEMO_MODE', '').lower() == 'true'
    return bool(os.environ.get('CSOPL_SMTP_PASSWORD')) and not demo


async def send_email(to: list[str], subject: str, body: str) -> None:
    """Send an HTML email. Body is markdown that gets rendered to HTML."""
    await send_html_email(to, subject, markdown.markdown(body))


async def send_html_email(to: list[str], subject: str, html: str) -> None:
    """Send each address its own copy, so recipients never see each other's addresses."""
    error = None
    for address in to:
        message = MessageSchema(
            subject=subject,
            recipients=[address],
            body=html,
            subtype=MessageType.html,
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
    footer = f"""
<p style="margin-top: 24px; color: #777; font-size: 12px">You're receiving this email because
{reason}. <a href="{url}" style="color: #777">Click here to stop receiving these.</a></p>"""
    await send_html_email([player_email], subject, html + footer)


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


async def send_match_reminder(
    player_email: str,
    player_id: int,
    player_name: str,
    opponent_name: str,
    opponent_rating: int,
    weight: str,
    when: str,
    match_id: int,
) -> None:
    """Tell a player who they play, the opponent's rating and the weight of the match."""
    body = f"""# Match Reminder

Hi {plain(player_name)},

You have a match {when}:

vs. {plain(opponent_name)} ({opponent_rating}) | Weight: **{weight}**

[Message your opponent]({UI_URL}/messages?match={match_id})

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

[Check the scores]({UI_URL}/score/{match_id})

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
        '<blockquote style="margin: 8px 0; padding-left: 12px; border-left: 3px solid #ccc">'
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
<p><a href="{chat_url}">Read and reply</a></p>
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
