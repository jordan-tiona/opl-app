"""Links in emails that let a player turn that kind of email off without signing in."""

from typing import Literal

import jwt

from services.auth import JWT_ALGORITHM, JWT_SECRET

EmailKind = Literal['notifications', 'reminders']

# The player setting that each kind of email follows.
SETTINGS: dict[EmailKind, str] = {
    'notifications': 'email_notifications',
    'reminders': 'match_reminders',
}

# Sign-in tokens have no audience, so neither kind of token works in place of the other.
_AUDIENCE = 'email-preferences'


def create_token(player_id: int, kind: EmailKind) -> str:
    """These don't expire: a link in an old email should still work."""
    payload = {'aud': _AUDIENCE, 'player_id': player_id, 'kind': kind}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def read_token(token: str) -> tuple[int, EmailKind]:
    """Raises jwt.PyJWTError if the token isn't one of ours."""
    payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM], audience=_AUDIENCE)
    return payload['player_id'], payload['kind']
