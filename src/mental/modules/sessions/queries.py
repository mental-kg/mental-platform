"""Завершённые занятия ученика для сводок других модулей."""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from mental.modules.sessions.models import StudySession


@dataclass(frozen=True, slots=True)
class CompletedSession:
    id: UUID
    kind: str
    unit_slug: str | None
    section_slug: str | None
    started_at: datetime
    finished_at: datetime


async def completed_sessions(db: AsyncSession, user: UUID, now: datetime) -> list[CompletedSession]:
    rows = await db.execute(
        select(
            StudySession.id,
            StudySession.kind,
            StudySession.unit_slug,
            StudySession.section_slug,
            StudySession.started_at,
            StudySession.finished_at,
        ).where(
            StudySession.owner_kind == "user",
            StudySession.owner_id == user,
            StudySession.finished_at <= now,
        )
    )
    return [CompletedSession(*row) for row in rows]


async def activity_revision(
    db: AsyncSession, user: UUID
) -> tuple[int, datetime | None, int | None]:
    row = (
        await db.execute(
            select(
                func.count(StudySession.id),
                func.max(StudySession.finished_at),
                func.sum(StudySession.sequence),
            ).where(StudySession.owner_kind == "user", StudySession.owner_id == user)
        )
    ).one()
    return row[0], row[1], row[2]
