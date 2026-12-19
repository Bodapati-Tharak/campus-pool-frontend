"""universities_workflow_a_suggestions

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-12-19 18:10:00.000000
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, Sequence[str], None] = "a1b2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    tables = set(insp.get_table_names())

    if "universities" not in tables:
        op.create_table(
            "universities",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("name", sa.String(length=180), nullable=False, unique=True),
            sa.Column("short_code", sa.String(length=30), nullable=False, unique=True),
            sa.Column("city", sa.String(length=100), nullable=False),
            sa.Column("state", sa.String(length=100), nullable=False, server_default="Tamil Nadu"),
            sa.Column("location", sa.String(length=255), nullable=False),
            sa.Column("description", sa.Text(), nullable=False, server_default=""),
            sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_universities_id", "universities", ["id"])

    if "campuses" in tables:
        campus_cols = {c["name"] for c in insp.get_columns("campuses")}
        with op.batch_alter_table("campuses") as batch_op:
            if "university_id" not in campus_cols:
                batch_op.add_column(sa.Column("university_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key(
                    "fk_campuses_university_id", "universities", ["university_id"], ["id"], ondelete="CASCADE"
                )
            if "is_demo" not in campus_cols:
                batch_op.add_column(
                    sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.text("true"))
                )

    if "orders" in tables:
        order_cols = {c["name"] for c in insp.get_columns("orders")}
        with op.batch_alter_table("orders") as batch_op:
            batch_op.alter_column("pool_id", existing_type=sa.Integer(), nullable=True)
            if "campus_id" not in order_cols:
                batch_op.add_column(sa.Column("campus_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_orders_campus_id", "campuses", ["campus_id"], ["id"])
            if "order_source" not in order_cols:
                batch_op.add_column(
                    sa.Column("order_source", sa.String(length=20), nullable=False, server_default="pool")
                )
            if "placed_at" not in order_cols:
                batch_op.add_column(sa.Column("placed_at", sa.DateTime(), nullable=True))

    if "payments" in tables:
        with op.batch_alter_table("payments") as batch_op:
            batch_op.alter_column("pool_id", existing_type=sa.Integer(), nullable=True)

    if "pickup_otps" in tables:
        with op.batch_alter_table("pickup_otps") as batch_op:
            batch_op.alter_column("pool_id", existing_type=sa.Integer(), nullable=True)

    if "pool_suggestions" not in tables:
        op.create_table(
            "pool_suggestions",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
            sa.Column("student_id", sa.Integer(), sa.ForeignKey("students.id", ondelete="CASCADE"), nullable=False),
            sa.Column("university_id", sa.Integer(), sa.ForeignKey("universities.id"), nullable=True),
            sa.Column("campus_id", sa.Integer(), sa.ForeignKey("campuses.id"), nullable=False),
            sa.Column("restaurant_id", sa.Integer(), sa.ForeignKey("restaurants.id"), nullable=False),
            sa.Column("target_pool_id", sa.Integer(), sa.ForeignKey("pools.id", ondelete="SET NULL"), nullable=True),
            sa.Column("compatible_order_ids", sa.JSON(), nullable=False),
            sa.Column("compatible_count", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("solo_delivery_fee", sa.Float(), nullable=False, server_default="40.0"),
            sa.Column("estimated_shared_fee", sa.Float(), nullable=False, server_default="20.0"),
            sa.Column("estimated_savings", sa.Float(), nullable=False, server_default="20.0"),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("responded_at", sa.DateTime(), nullable=True),
        )
        op.create_index("ix_pool_suggestions_id", "pool_suggestions", ["id"])
        op.create_index("ix_pool_suggestions_order_id", "pool_suggestions", ["order_id"])
        op.create_index("ix_pool_suggestions_student_id", "pool_suggestions", ["student_id"])
        op.create_index("ix_pool_suggestions_campus_id", "pool_suggestions", ["campus_id"])
        op.create_index("ix_pool_suggestions_status", "pool_suggestions", ["status"])


def downgrade() -> None:
    op.drop_table("pool_suggestions")
