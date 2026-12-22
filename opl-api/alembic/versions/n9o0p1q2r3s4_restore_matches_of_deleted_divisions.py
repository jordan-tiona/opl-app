"""restore the played matches of deleted divisions

Deleting a division used to delete its played matches too, which emptied the players' match
history. Matches of a deleted session stay deleted.

Revision ID: n9o0p1q2r3s4
Revises: m8n9o0p1q2r3
Create Date: 2026-12-22 17:00:00.000000

"""
from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'n9o0p1q2r3s4'
down_revision: Union[str, Sequence[str], None] = 'm8n9o0p1q2r3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        update matches set deleted = false
        where deleted and completed
          and division_id in (select division_id from divisions where deleted)
          and (session_id is null
               or session_id in (select session_id from sessions where not deleted))
        """
    )


def downgrade() -> None:
    # Which matches were restored isn't recorded, and they belong in the history anyway
    pass
