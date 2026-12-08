"""Keep the selected main ORT target range with the numeric goal."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "target_score_range_progress_0001"
down_revision: str | None = "progress_overview_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


_RANGE_CHECK = (
    "main_target_score_range IS NULL OR main_target_score_range IN "
    "('110', '130_150', '150_180', '180_plus')"
)


def upgrade() -> None:
    op.add_column(
        "accounts_consultation",
        sa.Column("main_target_score_range", sa.String(length=16), nullable=True),
    )
    op.add_column(
        "learning_goal",
        sa.Column("main_target_score_range", sa.String(length=16), nullable=True),
    )
    op.create_check_constraint(
        "ck_accounts_consultation_target_score_band_valid",
        "accounts_consultation",
        _RANGE_CHECK,
    )
    op.create_check_constraint(
        "ck_learning_goal_target_score_band_valid",
        "learning_goal",
        _RANGE_CHECK,
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_learning_goal_target_score_band_valid", "learning_goal", type_="check"
    )
    op.drop_constraint(
        "ck_accounts_consultation_target_score_band_valid",
        "accounts_consultation",
        type_="check",
    )
    op.drop_column("learning_goal", "main_target_score_range")
    op.drop_column("accounts_consultation", "main_target_score_range")
