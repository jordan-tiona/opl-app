"""Keeps scripts from touching a deployed database by accident.

opl-api/.env is loaded automatically, so a DATABASE_URL left in it would
otherwise send every script to that database.
"""

import sys

from sqlalchemy.engine import Engine

ALLOW_FLAG = '--allow-remote-db'


def require_local_db(engine: Engine) -> None:
    """Exit unless engine is SQLite or ALLOW_FLAG is on the command line.

    The flag is removed from sys.argv so scripts can parse their own arguments.
    """
    allowed = ALLOW_FLAG in sys.argv[1:]
    sys.argv[1:] = [arg for arg in sys.argv[1:] if arg != ALLOW_FLAG]
    if allowed or engine.dialect.name == 'sqlite':
        return
    sys.exit(
        f'Refusing to run against a non-SQLite database: {engine.url}\n'
        f'If you really mean this one, run again with {ALLOW_FLAG}.'
    )
