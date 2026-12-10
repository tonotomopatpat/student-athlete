"""flashcard reviews

Revision ID: 0006_flashcard_reviews
Revises: 0005_recommendation_policy
Create Date: 2026-12-10
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision: str = '0006_flashcard_reviews'
down_revision: str | Sequence[str] | None = '0005_recommendation_policy'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table('flashcard_reviews',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('card_id', sa.Integer(), nullable=False),
    sa.Column('box', sa.Integer(), nullable=False),
    sa.Column('due_on', sa.Date(), nullable=False),
    sa.Column('review_count', sa.Integer(), nullable=False),
    sa.Column('last_reviewed_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=6), 'mysql'), nullable=False),
    sa.ForeignKeyConstraint(['card_id'], ['flashcards.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id', 'card_id')
    )
    with op.batch_alter_table('flashcard_reviews', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_flashcard_reviews_card_id'), ['card_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_flashcard_reviews_user_id'), ['user_id'], unique=False)


def downgrade() -> None:
    # Dropping the table also drops its indexes; MySQL will not drop an index a foreign key uses on its own.
    op.drop_table('flashcard_reviews')
