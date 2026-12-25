"""add buy_ins

What a player pays to join a session, which covers their dues for their last two matches.

Revision ID: q2r3s4t5u6v7
Revises: p1q2r3s4t5u6
Create Date: 2026-12-25 18:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'q2r3s4t5u6v7'
down_revision: Union[str, Sequence[str], None] = 'p1q2r3s4t5u6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'buy_ins',
        sa.Column('buy_in_id', sa.Integer(), primary_key=True),
        sa.Column('session_id', sa.Integer(), sa.ForeignKey('sessions.session_id'), nullable=False),
        sa.Column('player_id', sa.Integer(), sa.ForeignKey('players.player_id'), nullable=False),
        sa.Column('amount', sa.Integer(), nullable=False),
        sa.Column('payment_method', sa.String(), nullable=True),
        sa.Column('player_confirmed_at', sa.DateTime(), nullable=True),
        sa.Column('admin_confirmed_at', sa.DateTime(), nullable=True),
        sa.Column('status', sa.String(), nullable=False),
        sa.UniqueConstraint('session_id', 'player_id'),
    )
    op.create_index('ix_buy_ins_player_id', 'buy_ins', ['player_id'])


def downgrade() -> None:
    op.drop_index('ix_buy_ins_player_id', 'buy_ins')
    op.drop_table('buy_ins')
