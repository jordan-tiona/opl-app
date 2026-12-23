"""The migrations, which the other tests skip by creating the tables from the models."""

import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy import create_engine, inspect
from sqlmodel import SQLModel


def test_a_new_sqlite_database_can_be_set_up(tmp_path):
    url = f'sqlite:///{(tmp_path / "new.db").as_posix()}'
    # In its own process, because the database is chosen on import
    result = subprocess.run(
        [sys.executable, '-m', 'alembic', 'upgrade', 'head'],
        cwd=Path(__file__).parent.parent,
        env={**os.environ, 'DATABASE_URL': url},
        capture_output=True,
        text=True,
    )
    assert result.returncode == 0, result.stderr

    engine = create_engine(url)
    database = inspect(engine)
    for table in SQLModel.metadata.sorted_tables:
        columns = {c['name'] for c in database.get_columns(table.name)}
        assert columns >= {c.name for c in table.columns}, table.name
    unique = database.get_unique_constraints('match_score_submissions')
    assert ['match_id', 'submitted_by_player_id'] in [u['column_names'] for u in unique]
    engine.dispose()
