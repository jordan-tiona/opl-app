"""add ended_at to sessions

Byes from weeks after a session ended don't count in its standings. When the sessions that are
already inactive ended isn't known, so theirs stays empty.

Revision ID: o0p1q2r3s4t5
Revises: n9o0p1q2r3s4
Create Date: 2026-12-22 22:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'o0p1q2r3s4t5'
down_revision: Union[str, Sequence[str], None] = 'n9o0p1q2r3s4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('sessions', sa.Column('ended_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('sessions', 'ended_at')
