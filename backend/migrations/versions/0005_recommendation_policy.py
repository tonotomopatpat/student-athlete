"""recommendation policy

Revision ID: 0005_recommendation_policy
Revises: 0004_question_reports
Create Date: 2026-12-06
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0005_recommendation_policy'
down_revision: str | Sequence[str] | None = '0004_question_reports'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Existing rows were chosen by the first Q-learning settings (learning rate 0.15, fixed exploration).
    with op.batch_alter_table('recommendations', schema=None) as batch_op:
        batch_op.add_column(sa.Column('policy', sa.String(length=20), server_default='q_learning:v0', nullable=False))
    with op.batch_alter_table('recommendations', schema=None) as batch_op:
        batch_op.alter_column('policy', existing_type=sa.String(length=20), server_default=None)


def downgrade() -> None:
    with op.batch_alter_table('recommendations', schema=None) as batch_op:
        batch_op.drop_column('policy')
