"""Недельные снимки прогноза ученика."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "progress_overview_0001"
down_revision: str | None = "learn_examples_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    _ = op.create_table(
        "progress_forecast_snapshot",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("week_start", sa.Date(), nullable=False),
        sa.Column("point", sa.Integer(), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["accounts_user.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "week_start"),
    )


def downgrade() -> None:
    op.drop_table("progress_forecast_snapshot")
