"""Цели ученика: одна строка на пользователя.

Строки нет — целей ещё не задавали (все поля пусты, версия 0). `revision` растёт с каждой
принятой правкой: фронтенд присылает версию, которую видел, и устаревшая отправка (другая
вкладка) получает 409 вместо тихой перезаписи — как в study_plan_state.
`subject_targets` — {код предмета: целевой балл}, коды из `core.subjects.PROFILE_SUBJECTS`.
"""

import uuid
from datetime import date, datetime

import sqlalchemy as sa
from sqlalchemy import CheckConstraint, Date, DateTime, Double, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from mental.db.base import Base
from mental.modules.learning_goals.rules import (
    DAILY_MINUTES_MAX,
    DAILY_MINUTES_MIN,
    MAIN_SCORE_MAX,
    MAIN_SCORE_MIN,
)


class LearningGoal(Base):
    __tablename__ = "learning_goal"
    __table_args__ = (
        CheckConstraint(
            f"main_target_score BETWEEN {MAIN_SCORE_MIN} AND {MAIN_SCORE_MAX}",
            name="main_target_score_range",
        ),
        CheckConstraint(
            "main_target_score_range IS NULL OR main_target_score_range IN "
            "('110', '130_150', '150_180', '180_plus')",
            name="main_target_score_band_valid",
        ),
        CheckConstraint(
            f"daily_minutes BETWEEN {DAILY_MINUTES_MIN} AND {DAILY_MINUTES_MAX}",
            name="daily_minutes_range",
        ),
        CheckConstraint("jsonb_typeof(subject_targets) = 'object'", name="subject_targets_object"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), primary_key=True
    )
    main_target_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    main_target_score_range: Mapped[str | None] = mapped_column(String(16), nullable=True)
    subject_targets: Mapped[dict[str, int]] = mapped_column(JSONB, default=dict)
    exam_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    daily_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    revision: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=sa.func.now(), onupdate=sa.func.now()
    )


class LearningLevel(Base):
    """Уровень ученика в разделе банка для адаптивной сложности (learning_goals/difficulty.py).

    θ — на шкале уровней заданий (1–5,65), `answers` — сколько ответов раздела учтено (от него
    зависит шаг обновления). Строка появляется при первом новом ответе в разделе.
    """

    __tablename__ = "learning_goals_level"
    __table_args__ = (
        CheckConstraint("theta BETWEEN 1 AND 5.66", name="theta_range"),
        CheckConstraint("answers >= 0", name="answers_nonnegative"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), primary_key=True
    )
    section: Mapped[str] = mapped_column(String(32), primary_key=True)
    theta: Mapped[float] = mapped_column(Double)
    answers: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=sa.func.now()
    )
