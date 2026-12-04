"""trainer client links

Revision ID: 002_trainer_client
Revises: 001_initial
Create Date: 2026-05-27

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "002_trainer_client"
down_revision: Union[str, None] = "001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("trainer_username", sa.String(), nullable=True))
    op.add_column("users", sa.Column("display_name", sa.String(), nullable=True))
    op.create_index(
        op.f("ix_users_trainer_username"), "users", ["trainer_username"], unique=True
    )

    op.create_table(
        "trainer_client_links",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("trainer_id", sa.Integer(), nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column(
            "requested_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["trainer_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["client_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("trainer_id", "client_id", name="uq_trainer_client"),
    )
    op.create_index(
        op.f("ix_trainer_client_links_trainer_id"),
        "trainer_client_links",
        ["trainer_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_trainer_client_links_client_id"),
        "trainer_client_links",
        ["client_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_trainer_client_links_status"),
        "trainer_client_links",
        ["status"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_trainer_client_links_status"), table_name="trainer_client_links")
    op.drop_index(op.f("ix_trainer_client_links_client_id"), table_name="trainer_client_links")
    op.drop_index(op.f("ix_trainer_client_links_trainer_id"), table_name="trainer_client_links")
    op.drop_table("trainer_client_links")
    op.drop_index(op.f("ix_users_trainer_username"), table_name="users")
    op.drop_column("users", "display_name")
    op.drop_column("users", "trainer_username")
