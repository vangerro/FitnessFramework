"""archive removed plan days and exercises without deleting logged sets

Revision ID: 003_plan_archive
Revises: 002_trainer_client
Create Date: 2026-12-04

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "003_plan_archive"
down_revision: Union[str, None] = "002_trainer_client"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _has_column(table: str, column: str) -> bool:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if table not in inspector.get_table_names():
        return False
    return column in {item["name"] for item in inspector.get_columns(table)}


def upgrade() -> None:
    if not _has_column("workouts", "archived"):
        op.add_column(
            "workouts",
            sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()),
        )
    if not _has_column("exercises", "archived"):
        op.add_column(
            "exercises",
            sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()),
        )


def downgrade() -> None:
    if _has_column("exercises", "archived"):
        op.drop_column("exercises", "archived")
    if _has_column("workouts", "archived"):
        op.drop_column("workouts", "archived")
