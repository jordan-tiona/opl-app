"""add match messages and turn player emails on

Revision ID: h3i4j5k6l7m8
Revises: g2h3i4j5k6l7
Create Date: 2026-12-19

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'h3i4j5k6l7m8'
down_revision: Union[str, None] = 'g2h3i4j5k6l7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'match_messages',
        sa.Column('message_id', sa.Integer(), primary_key=True),
        sa.Column('match_id', sa.Integer(), sa.ForeignKey('matches.match_id'), nullable=False),
        sa.Column('sender_id', sa.Integer(), sa.ForeignKey('players.player_id'), nullable=False),
        sa.Column('body', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('read_at', sa.DateTime(), nullable=True),
        sa.Column('notified_at', sa.DateTime(), nullable=True),
    )
    op.create_index('ix_match_messages_match_id', 'match_messages', ['match_id'])

    # Emails are now on by default. Players never had a working switch, so "off"
    # was only ever the old default and not something they chose.
    players = sa.table(
        'players',
        sa.column('email_notifications', sa.Boolean()),
        sa.column('match_reminders', sa.Boolean()),
    )
    op.execute(players.update().values(email_notifications=True, match_reminders=True))


def downgrade() -> None:
    op.drop_index('ix_match_messages_match_id', table_name='match_messages')
    op.drop_table('match_messages')
