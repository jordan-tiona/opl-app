"""add mismatch_emailed_at to matches

Limits how often a player is emailed because their opponent changed a score.

Revision ID: p1q2r3s4t5u6
Revises: o0p1q2r3s4t5
Create Date: 2026-12-23 20:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'p1q2r3s4t5u6'
down_revision: Union[str, Sequence[str], None] = 'o0p1q2r3s4t5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('matches', sa.Column('mismatch_emailed_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('matches', 'mismatch_emailed_at')
