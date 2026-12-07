"""store a birthday and calculate age from it

Revision ID: 005_user_birthday
Revises: 004_optional_measurements
Create Date: 2026-12-04

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "005_user_birthday"
down_revision: Union[str, None] = "004_optional_measurements"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "users" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("users")}
    if "birthday" not in columns:
        op.add_column("users", sa.Column("birthday", sa.Date(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "users" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("users")}
    if "birthday" in columns:
        op.drop_column("users", "birthday")
