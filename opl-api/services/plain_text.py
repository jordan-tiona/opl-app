"""Keeping text that players type from turning into links, images or formatting."""

import re
import unicodedata

# A web address. A period needs two letters after it, so that initials like J.R. are fine. Other
# characters, like the slash in "n/a", can't do anything without one: see plain().
_LINK = re.compile(r'://|www\.|\w\.[^\W\d_]{2,}', re.IGNORECASE)


# The web addresses the chat makes clickable: app/lib/links.ts in the UI has the same rule.
# Without https://, one needs www., a common ending or a path. Accents can be separate characters.
_W = r'\w\u0300-\u036f'
_CHAT_LINK = re.compile(
    r'https?://\S+'
    rf'|(?<![@.{_W}-])(?:www\.[^\W_]\S*|[{_W}-]+(?:\.[{_W}-]+)*\.(?:'
    rf'(?:com|net|org)(?![@{_W}-]|\.[^\W_])(?::\d+)?(?:[/?#]\S*)?|[a-z]{{2,}}(?::\d+)?/\S+))',
    re.IGNORECASE,
)
# What ends the sentence around an address, with curly quotes and the ellipsis character
_AFTER_LINK = '.,!?;:\'"<>\u2018\u2019\u201c\u201d\u2026'


def _trim_link(link: str) -> str:
    """The address without the punctuation after it. A bracket stays if it was opened inside."""
    while link[-1] in _AFTER_LINK or any(
        link[-1] == close and link.count(close) > link.count(opening)
        for opening, close in ('()', '[]')
    ):
        link = link[:-1]
    return link


def split_links(text: str) -> list[str]:
    """The text cut up at its web addresses, which are every second part."""
    parts, end = [], 0
    for match in _CHAT_LINK.finditer(text):
        link = _trim_link(match.group())
        parts += [text[end : match.start()], link]
        end = match.start() + len(link)
    return [*parts, text[end:]]


# An email address, which is left alone, or a period that could be part of a web address
_EMAIL_OR_PERIOD = re.compile(r'(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\.(?=[^\W\d_]{2})')


def break_links(text: str) -> str:
    """The text with an invisible character in anything an email app might make clickable.

    This is for what split_links leaves: evil.example is a web address, but so is "Tuesday.See".
    """
    return _EMAIL_OR_PERIOD.sub(lambda m: m[0] if '@' in m[0] else '.\u200c', text)


def _visible(text: str) -> str:
    """The text without separate accents and invisible characters, which can hide an address."""
    return ''.join(
        c
        for c in unicodedata.normalize('NFKC', text)
        if c.isspace() or unicodedata.category(c) not in ('Mn', 'Me', 'Cc', 'Cf')
    )


def looks_like_a_link(text: str) -> bool:
    return bool(_LINK.search(_visible(text)))


def plain(text: str) -> str:
    """The text for use inside Markdown, where it shows up as it was typed, and not as a link.

    Subject lines and HTML don't need this: they aren't Markdown.
    """
    line = break_links(' '.join(text.split()))
    return ''.join(c if c.isalnum() or c == ' ' else f'&#{ord(c)};' for c in line)
