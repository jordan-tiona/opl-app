"""The look of every email: the site's dark panels, gold buttons and condensed headings.

Email apps ignore most modern CSS and some drop <style> tags, so this uses tables, and every style
is written on the element itself.
"""

import os
import re
from html import escape

from services.plain_text import break_links

# Where the links in emails point.
UI_URL = os.environ.get('UI_URL', 'https://www.csopl.com').rstrip('/')
# On its own dark background, because some email apps in dark mode turn a dark email light, and the
# lettering is nearly white
LOGO_URL = f'{UI_URL}/img/csopl-logo-email.png'

# The same colors as app/theme.ts in the UI
INK = '#05070d'
PANEL = '#0d1220'
RAISED = '#151c30'
BORDER = '#28324d'
TEXT = '#f8fafc'
MUTED = '#a6b2c9'
GOLD = '#f6bb2f'
BLUE = '#4cc9f0'

FONT = "Barlow, Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif"
# Web fonts don't load in most email apps, so this names the condensed fonts phones and PCs have
CONDENSED = (
    "'Barlow Condensed', 'Avenir Next Condensed', 'Roboto Condensed', 'Arial Narrow', "
    'Helvetica, Arial, sans-serif'
)
_HEADING = (
    # Bolder than 700, Windows would swap Arial for the much wider Arial Black
    f'color: {TEXT}; font-family: {CONDENSED}; font-weight: 700; line-height: 1.15; '
    'text-transform: uppercase'
)

_TAG_STYLES = {
    'a': f'color: {GOLD}; text-decoration: underline',
    'p': 'margin: 0 0 16px',
    'h1': f'margin: 24px 0 10px; font-size: 24px; {_HEADING}',
    'h2': f'margin: 24px 0 10px; font-size: 22px; {_HEADING}',
    'h3': f'margin: 24px 0 10px; font-size: 20px; {_HEADING}',
    'ul': 'margin: 0 0 16px; padding: 0 0 0 22px',
    'ol': 'margin: 0 0 16px; padding: 0 0 0 22px',
    'li': 'margin: 0 0 8px',
    'blockquote': (
        f'margin: 0 0 12px; padding: 12px 16px; background-color: {RAISED}; '
        f'border-left: 3px solid {GOLD}; border-radius: 8px'
    ),
    'hr': f'margin: 24px 0; border: 0; border-top: 1px solid {BORDER}',
}
_TAG = re.compile(rf'<({"|".join(_TAG_STYLES)})(?=[\s>/])(?![^>]*\sstyle=)')

# A link to the site in a paragraph of its own
_ACTION = re.compile(rf'<p><a href="({re.escape(UI_URL)}[^"]*)">([^<]*)</a></p>')


def _button(match: re.Match) -> str:
    url, label = match.groups()
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0" '
        'style="margin: 8px 0 24px"><tr>'
        f'<td bgcolor="{GOLD}" style="background-color: {GOLD}; border-radius: 12px">'
        f'<a style="display: inline-block; padding: 14px 24px; color: {INK}; font-family: {FONT}; '
        f'font-size: 17px; font-weight: 700; line-height: 1.2; text-decoration: none" href="{url}">'
        f'{label}</a></td></tr></table>'
    )


def match_card(opponent: str, rating: int, weight: int, opponent_weight: int) -> str:
    """This week's opponent and the weight, like the match on a player's home page.

    opponent is HTML. The player's own weight is gold and the opponent's is blue, as in the app.
    """
    label = f'color: {MUTED}; font-size: 14px; line-height: 1.4'
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'bgcolor="{RAISED}" style="margin: 0 0 16px; background-color: {RAISED}; '
        f'border: 1px solid {BORDER}; border-radius: 14px"><tr>'
        '<td style="padding: 16px 18px">'
        f'<div style="{label}">You play</div>'
        f'<div style="color: {TEXT}; font-size: 20px; font-weight: 700; line-height: 1.3">'
        f'{opponent}</div>'
        f'<div style="{label}">Rating {rating}</div></td>'
        '<td align="right" style="padding: 16px 18px; white-space: nowrap">'
        f'<div style="{label}">Weight</div>'
        f'<div style="color: {MUTED}; font-family: {CONDENSED}; font-size: 34px; '
        'font-weight: 700; line-height: 1.1">'
        f'<span style="color: {GOLD}">{weight}</span>:'
        f'<span style="color: {BLUE}">{opponent_weight}</span></div></td></tr></table>'
    )


def schedule_table(rows: list[tuple[int, str, str | None]]) -> str:
    """A player's matches: the week, its dates and the opponent, or None for a bye.

    The dates and the opponent are HTML.
    """
    cells = []
    for i, (week, dates, opponent) in enumerate(rows):
        line = f'border-top: 1px solid {BORDER}; ' if i else ''
        who = (
            f'<td align="right" style="{line}padding: 10px 16px; color: {MUTED}">Bye</td>'
            if opponent is None
            else f'<td align="right" style="{line}padding: 10px 16px; color: {TEXT}; '
            f'font-weight: 700">{opponent}</td>'
        )
        cells.append(
            f'<tr><td style="{line}padding: 10px 0 10px 16px; white-space: nowrap">'
            f'<div style="color: {TEXT}; line-height: 1.3">Week {week}</div>'
            f'<div style="color: {MUTED}; font-size: 14px; line-height: 1.4">{dates}</div></td>'
            f'{who}</tr>'
        )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'bgcolor="{RAISED}" style="margin: 0 0 16px; background-color: {RAISED}; '
        f'border: 1px solid {BORDER}; border-radius: 14px; font-size: 16px">'
        f'{"".join(cells)}</table>'
    )


def render_email(title: str, content: str, footer: str = '') -> str:
    """A whole email. title is plain text, content and footer are HTML."""
    content = _ACTION.sub(_button, content)
    content = _TAG.sub(lambda m: f'<{m[1]} style="{_TAG_STYLES[m[1]]}"', content)
    # Titles can have a player's name in them
    title = escape(break_links(title))
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>{title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: {INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" \
bgcolor="{INK}" style="background-color: {INK}"><tr><td align="center" style="padding: 24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" \
style="max-width: 560px">
<tr><td align="center" style="padding: 0 0 10px">
<a style="color: {GOLD}; font-family: {CONDENSED}; font-size: 28px; font-weight: 700; \
text-decoration: none" href="{UI_URL}"><img src="{LOGO_URL}" width="148" height="68" alt="CSOPL" \
style="display: block; border: 0"></a></td></tr>
<tr><td bgcolor="{PANEL}" style="padding: 28px 24px 12px; background-color: {PANEL}; \
border: 1px solid {BORDER}; border-radius: 20px; color: {TEXT}; font-family: {FONT}; \
font-size: 17px; line-height: 1.5; word-break: break-word">
<h1 style="margin: 0 0 18px; font-size: 32px; {_HEADING}">{title}</h1>
{content}
</td></tr>
<tr><td align="center" style="padding: 20px 16px 0; color: {MUTED}; font-family: {FONT}; \
font-size: 13px; line-height: 1.5">
{footer}
<div>Colorado Springs One-Pocket League</div>
</td></tr></table>
</td></tr></table>
</body>
</html>"""
