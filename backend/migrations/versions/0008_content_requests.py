"""content requests

Revision ID: 0008_content_requests
Revises: 0007_team_role
Create Date: 2026-12-10
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision: str = '0008_content_requests'
down_revision: str | Sequence[str] | None = '0007_team_role'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table('content_requests',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('kind', sa.String(length=10), nullable=False),
    sa.Column('name', sa.String(length=120), nullable=False),
    sa.Column('request_key', sa.String(length=160), nullable=False),
    sa.Column('subject_id', sa.Integer(), nullable=True),
    sa.Column('status', sa.String(length=10), nullable=False),
    sa.Column('team_note', sa.String(length=500), nullable=False),
    sa.Column('created_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=6), 'mysql'), nullable=False),
    sa.Column('updated_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=6), 'mysql'), nullable=False),
    sa.ForeignKeyConstraint(['subject_id'], ['subjects.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('request_key')
    )
    with op.batch_alter_table('content_requests', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_content_requests_subject_id'), ['subject_id'], unique=False)
    op.create_table('content_request_votes',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('request_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=6), 'mysql'), nullable=False),
    sa.ForeignKeyConstraint(['request_id'], ['content_requests.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('request_id', 'user_id')
    )
    with op.batch_alter_table('content_request_votes', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_content_request_votes_request_id'), ['request_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_content_request_votes_user_id'), ['user_id'], unique=False)


def downgrade() -> None:
    # Dropping a table also drops its indexes; MySQL will not drop an index a foreign key uses on its own.
    op.drop_table('content_request_votes')
    op.drop_table('content_requests')
