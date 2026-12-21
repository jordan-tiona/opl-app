"""add how disputes were settled, and forfeits

Revision ID: m8n9o0p1q2r3
Revises: l7m8n9o0p1q2
Create Date: 2026-12-21 20:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'm8n9o0p1q2r3'
down_revision: Union[str, Sequence[str], None] = 'l7m8n9o0p1q2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('matches') as batch:
        batch.add_column(sa.Column('dispute_outcome', sa.String(), nullable=True))
        batch.add_column(sa.Column('forfeited_by_player_id', sa.Integer(), nullable=True))
        batch.create_foreign_key(
            'fk_matches_forfeited_by_player_id', 'players', ['forfeited_by_player_id'], ['player_id']
        )
    op.create_table(
        'forfeits',
        sa.Column('forfeit_id', sa.Integer(), primary_key=True),
        sa.Column('player_id', sa.Integer(), sa.ForeignKey('players.player_id'), nullable=False),
        sa.Column('session_id', sa.Integer(), sa.ForeignKey('sessions.session_id'), nullable=False),
        sa.Column('strike_id', sa.Integer(), sa.ForeignKey('strikes.strike_id'), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('reversed_at', sa.DateTime(), nullable=True),
    )
    op.create_index('ix_forfeits_player_id', 'forfeits', ['player_id'])
    op.create_index('ix_forfeits_session_id', 'forfeits', ['session_id'])

    # Disputes so far were all settled by the admin
    op.execute("update matches set dispute_outcome = 'admin' where disputed_at is not null")


def downgrade() -> None:
    op.drop_index('ix_forfeits_session_id', 'forfeits')
    op.drop_index('ix_forfeits_player_id', 'forfeits')
    op.drop_table('forfeits')
    if op.get_bind().dialect.name == 'sqlite':
        # Rebuilding the table drops the column's foreign key with it, whatever its name
        with op.batch_alter_table('matches', recreate='always') as batch:
            batch.drop_column('forfeited_by_player_id')
            batch.drop_column('dispute_outcome')
    else:
        op.drop_column('matches', 'forfeited_by_player_id')
        op.drop_column('matches', 'dispute_outcome')
