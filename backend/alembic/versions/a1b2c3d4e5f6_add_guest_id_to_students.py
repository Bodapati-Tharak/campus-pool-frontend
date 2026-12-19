"""add_guest_id_to_students

Revision ID: a1b2c3d4e5f6
Revises: f64cf0fd7bdb
Create Date: 2026-12-18 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "f64cf0fd7bdb"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add guest_id column and unique index to students."""
    op.add_column("students", sa.Column("guest_id", sa.String(length=64), nullable=True))
    op.create_index(op.f("ix_students_guest_id"), "students", ["guest_id"], unique=True)


def downgrade() -> None:
    """Remove guest_id column and index from students."""
    op.drop_index(op.f("ix_students_guest_id"), table_name="students")
    op.drop_column("students", "guest_id")
