"""add payment names to players

The names on a player's own payment accounts, so the admin can tell whose payment is whose.

Revision ID: r3s4t5u6v7w8
Revises: q2r3s4t5u6v7
Create Date: 2026-12-25 19:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'r3s4t5u6v7w8'
down_revision: Union[str, Sequence[str], None] = 'q2r3s4t5u6v7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMNS = ('cashapp_name', 'venmo_name', 'zelle_name')


def upgrade() -> None:
    for name in COLUMNS:
        op.add_column('players', sa.Column(name, sa.String(), nullable=False, server_default=''))


def downgrade() -> None:
    for name in reversed(COLUMNS):
        op.drop_column('players', name)
