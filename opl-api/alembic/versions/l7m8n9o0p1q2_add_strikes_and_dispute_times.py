"""add strikes, and when a match's scores were mismatched and disputed

Revision ID: l7m8n9o0p1q2
Revises: k6l7m8n9o0p1
Create Date: 2026-12-21 19:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'l7m8n9o0p1q2'
down_revision: Union[str, Sequence[str], None] = 'k6l7m8n9o0p1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'strikes',
        sa.Column('strike_id', sa.Integer(), primary_key=True),
        sa.Column('player_id', sa.Integer(), sa.ForeignKey('players.player_id'), nullable=False),
        sa.Column('match_id', sa.Integer(), sa.ForeignKey('matches.match_id'), nullable=True),
        sa.Column('reason', sa.String(), nullable=False),
        sa.Column('given_at', sa.DateTime(), nullable=False),
        sa.Column('given_by_user_id', sa.Integer(), sa.ForeignKey('users.user_id'), nullable=True),
        sa.Column('removed_at', sa.DateTime(), nullable=True),
    )
    op.create_index('ix_strikes_player_id', 'strikes', ['player_id'])
    op.add_column('matches', sa.Column('mismatched_at', sa.DateTime(), nullable=True))
    op.add_column('matches', sa.Column('disputed_at', sa.DateTime(), nullable=True))

    # Matches from before: a score that ever needed review was mismatched, and one that was
    # escalated, or that the admin settled by rejecting a score, was disputed. The exact time
    # it was disputed isn't kept, so it takes the time of the mismatch.
    op.execute(
        """
        update matches set mismatched_at = (
            select min(s.needs_review_since) from match_score_submissions s
            where s.match_id = matches.match_id
        )
        """
    )
    op.execute(
        """
        update matches set disputed_at = mismatched_at
        where mismatched_at is not null and (
            score_status = 'disputed' or exists (
                select 1 from match_score_submissions s
                where s.match_id = matches.match_id and s.status in ('disputed', 'rejected')
            )
        )
        """
    )


def downgrade() -> None:
    op.drop_column('matches', 'disputed_at')
    op.drop_column('matches', 'mismatched_at')
    op.drop_index('ix_strikes_player_id', 'strikes')
    op.drop_table('strikes')
