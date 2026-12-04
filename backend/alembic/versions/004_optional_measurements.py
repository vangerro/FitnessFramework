"""optional circumference points, including shoulder, legs, and calves

Revision ID: 004_optional_measurements
Revises: 003_plan_archive
Create Date: 2026-12-04

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "004_optional_measurements"
down_revision: Union[str, None] = "003_plan_archive"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_NEW_COLUMNS = ("shoulder", "legs", "calves")
_EXISTING_COLUMNS = ("chest", "waist", "arms")


def _columns(table: str) -> dict[str, dict]:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if table not in inspector.get_table_names():
        return {}
    return {column["name"]: column for column in inspector.get_columns(table)}


def upgrade() -> None:
    columns = _columns("body_measurements")
    if not columns:
        return
    for name in _NEW_COLUMNS:
        if name not in columns:
            op.add_column("body_measurements", sa.Column(name, sa.Numeric(5, 2), nullable=True))
    for name in _EXISTING_COLUMNS:
        column = columns.get(name)
        if column is not None and column.get("nullable") is False:
            op.alter_column("body_measurements", name, existing_type=sa.Numeric(5, 2), nullable=True)


def downgrade() -> None:
    columns = _columns("body_measurements")
    for name in _NEW_COLUMNS:
        if name in columns:
            op.drop_column("body_measurements", name)
    for name in _EXISTING_COLUMNS:
        if name in columns:
            op.alter_column("body_measurements", name, existing_type=sa.Numeric(5, 2), nullable=False)
