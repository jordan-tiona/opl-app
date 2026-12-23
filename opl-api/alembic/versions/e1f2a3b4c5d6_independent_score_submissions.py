"""independent score submissions

Revision ID: e1f2a3b4c5d6
Revises: d4e5f6a7b8c9
Branch Labels: None
Depends On: None

Move from a single shared submission per match to one submission per player per match.
Each player submits independently; the backend compares and auto-confirms or flags for
review.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'e1f2a3b4c5d6'
down_revision: Union[str, None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # SQLite can only add a constraint by rebuilding the table, which batch mode does
    with op.batch_alter_table('match_score_submissions') as batch_op:
        # For the 24-hour escalation window
        batch_op.add_column(sa.Column('needs_review_since', sa.DateTime(), nullable=True))
        # Enforce one submission per player per match
        batch_op.create_unique_constraint(
            'uq_match_score_submissions_match_player', ['match_id', 'submitted_by_player_id']
        )

    # needs_review is a new score_status value — no DB constraint change needed
    # (score_status is a plain VARCHAR), but update the server_default comment
    # by ensuring existing 'pending' rows stay valid (nothing to do).


def downgrade() -> None:
    with op.batch_alter_table('match_score_submissions') as batch_op:
        batch_op.drop_constraint('uq_match_score_submissions_match_player', type_='unique')
        batch_op.drop_column('needs_review_since')
