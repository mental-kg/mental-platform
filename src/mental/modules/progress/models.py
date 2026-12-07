"""Недельные точки тренировочной оценки."""

from datetime import date, datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from mental.db.base import Base


class ForecastSnapshot(Base):
    __tablename__ = "progress_forecast_snapshot"

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), primary_key=True
    )
    week_start: Mapped[date] = mapped_column(primary_key=True)
    point: Mapped[int]
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
