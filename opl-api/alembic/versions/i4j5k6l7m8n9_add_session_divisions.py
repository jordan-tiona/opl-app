"""let each session have its own divisions

Revision ID: i4j5k6l7m8n9
Revises: h3i4j5k6l7m8
Create Date: 2026-12-19

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'i4j5k6l7m8n9'
down_revision: Union[str, None] = 'h3i4j5k6l7m8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'session_divisions',
        sa.Column(
            'session_id', sa.Integer(), sa.ForeignKey('sessions.session_id'), primary_key=True
        ),
        sa.Column(
            'division_id', sa.Integer(), sa.ForeignKey('divisions.division_id'), primary_key=True
        ),
    )
    # Sessions used to include every active division. Keep the ones that have matches,
    # or all of them if the session hasn't been scheduled.
    op.execute(
        """
        INSERT INTO session_divisions (session_id, division_id)
        SELECT DISTINCT session_id, division_id FROM matches
        WHERE session_id IS NOT NULL AND deleted = false
        """
    )
    op.execute(
        """
        INSERT INTO session_divisions (session_id, division_id)
        SELECT s.session_id, d.division_id FROM sessions s CROSS JOIN divisions d
        WHERE d.active = true AND d.deleted = false AND NOT EXISTS (
            SELECT 1 FROM session_divisions sd WHERE sd.session_id = s.session_id
        )
        """
    )


def downgrade() -> None:
    op.drop_table('session_divisions')
