"""let old session date columns be empty

Session dates are worked out from the matches now, so nothing fills these columns
in. Databases created before that still require them, which blocks new sessions.

Revision ID: j5k6l7m8n9o0
Revises: i4j5k6l7m8n9
Create Date: 2026-12-19 18:30:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'j5k6l7m8n9o0'
down_revision: Union[str, Sequence[str], None] = 'i4j5k6l7m8n9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    columns = {c['name']: c for c in sa.inspect(op.get_bind()).get_columns('sessions')}
    to_change = [n for n in ('start_date', 'end_date') if n in columns and not columns[n]['nullable']]
    if not to_change:
        return

    with op.batch_alter_table('sessions') as batch_op:
        for name in to_change:
            batch_op.alter_column(name, existing_type=sa.String(), nullable=True)


def downgrade() -> None:
    # Sessions created since then have no dates, so the columns can't be required again.
    pass
