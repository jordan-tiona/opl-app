"""add no-shows

Reports from players whose opponent didn't answer or show up, and the strike that made a match a
bye.

Revision ID: s4t5u6v7w8x9
Revises: r3s4t5u6v7w8
Create Date: 2026-12-25 20:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 's4t5u6v7w8x9'
down_revision: Union[str, Sequence[str], None] = 'r3s4t5u6v7w8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'no_show_reports',
        sa.Column('report_id', sa.Integer(), primary_key=True),
        sa.Column('match_id', sa.Integer(), sa.ForeignKey('matches.match_id'), nullable=False),
        sa.Column('reporter_id', sa.Integer(), sa.ForeignKey('players.player_id'), nullable=False),
        sa.Column('note', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('resolved_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('match_id', 'reporter_id'),
    )
    op.create_index('ix_no_show_reports_match_id', 'no_show_reports', ['match_id'])
    op.add_column('matches', sa.Column('no_show_strike_id', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('matches', 'no_show_strike_id')
    op.drop_index('ix_no_show_reports_match_id', table_name='no_show_reports')
    op.drop_table('no_show_reports')
