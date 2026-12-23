"""Keeping text that players type from turning into links, images or formatting."""

import re

# A web address, or characters that only links and HTML need. A period needs two letters after it,
# so that initials like J.R. are fine.
_LINK = re.compile(r'://|www\.|\w\.[^\W\d_]{2,}|[/\\@<>\[\]]', re.IGNORECASE)


def looks_like_a_link(text: str) -> bool:
    return bool(_LINK.search(text))


def plain(text: str) -> str:
    """The text for use inside Markdown, where it shows up exactly as it was typed.

    Subject lines and HTML don't need this: they aren't Markdown.
    """
    line = ' '.join(text.split())
    return ''.join(c if c.isalnum() or c == ' ' else f'&#{ord(c)};' for c in line)
