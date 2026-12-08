"""Наблюдения ученика для сводок без текста ответов и материалов банка."""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from mental.modules.exam.scoring import js_round
from mental.modules.mastery.models import AnswerEvent, ScoreForecast


@dataclass(frozen=True, slots=True)
class AnswerObservation:
    key: str
    unit_slug: str | None
    subject_slug: str | None
    kind: str
    correct: bool
    elapsed_ms: int
    answered_at: datetime


async def observations(db: AsyncSession, user: UUID, now: datetime) -> list[AnswerObservation]:
    rows = await db.execute(
        select(
            AnswerEvent.event_key,
            AnswerEvent.unit_slug,
            AnswerEvent.subject_slug,
            AnswerEvent.kind,
            AnswerEvent.correct,
            AnswerEvent.elapsed_ms,
            AnswerEvent.answered_at,
        ).where(
            AnswerEvent.owner_kind == "user",
            AnswerEvent.owner_id == user,
            AnswerEvent.answered_at <= now,
        )
    )
    return [AnswerObservation(*row) for row in rows]


async def diagnostic_point(db: AsyncSession, user: UUID, now: datetime) -> int | None:
    row = (
        await db.execute(
            select(ScoreForecast.lower, ScoreForecast.upper)
            .where(
                ScoreForecast.owner_kind == "user",
                ScoreForecast.owner_id == user,
                ScoreForecast.source == "diagnostic",
                ScoreForecast.recorded_at <= now,
            )
            .order_by(ScoreForecast.recorded_at.desc())
            .limit(1)
        )
    ).one_or_none()
    return None if row is None else js_round((row.lower + row.upper) / 2)


async def activity_revision(db: AsyncSession, user: UUID) -> tuple[object, ...]:
    answers = select(func.count(AnswerEvent.id), func.max(AnswerEvent.answered_at)).where(
        AnswerEvent.owner_kind == "user", AnswerEvent.owner_id == user
    )
    diagnostics = select(
        func.count(ScoreForecast.reference), func.max(ScoreForecast.recorded_at)
    ).where(
        ScoreForecast.owner_kind == "user",
        ScoreForecast.owner_id == user,
        ScoreForecast.source == "diagnostic",
    )
    answer_revision = (await db.execute(answers)).one()
    diagnostic_revision = (await db.execute(diagnostics)).one()
    return (*answer_revision, *diagnostic_revision)
