"""allow buy-ins without a session

New players can pay before there's a session or division to put them in.

Revision ID: t5u6v7w8x9y0
Revises: s4t5u6v7w8x9
Create Date: 2026-12-25 20:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 't5u6v7w8x9y0'
down_revision: Union[str, Sequence[str], None] = 's4t5u6v7w8x9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('buy_ins') as batch_op:
        batch_op.alter_column('session_id', existing_type=sa.Integer(), nullable=True)
    op.create_index(
        'uq_buy_ins_player_without_session',
        'buy_ins',
        ['player_id'],
        unique=True,
        sqlite_where=sa.text('session_id IS NULL'),
        postgresql_where=sa.text('session_id IS NULL'),
    )


def downgrade() -> None:
    # The column stays as it is: requiring a session again would mean deleting payments
    op.drop_index('uq_buy_ins_player_without_session', 'buy_ins')
