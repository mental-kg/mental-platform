"""Запись завершения занятия. Отдельный файл без зависимостей от других модулей обучения:
его вызывает и «Мой план» (`study_plan.service`), и этот модуль, без циклического импорта.
"""

import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from mental.modules.learning.models import LearningCompletion


async def activity_revision(
    db: AsyncSession, user_id: uuid.UUID
) -> tuple[int, datetime | None, int | None]:
    row = (
        await db.execute(
            select(
                func.count(LearningCompletion.user_id),
                func.max(LearningCompletion.updated_at),
                func.sum(LearningCompletion.attempts),
            ).where(LearningCompletion.user_id == user_id)
        )
    ).one()
    return row[0], row[1], row[2]


async def record_completion(  # noqa: PLR0913 - именованные поля одного завершения
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    kind: str,
    item_id: str,
    subject_id: str,
    title: str,
    minutes: int,
    correct: int,
    total: int,
    now: datetime,
) -> None:
    """Первое завершение — новая строка; повтор — новый результат, `attempts` + 1.

    Одна команда INSERT … ON CONFLICT DO UPDATE: две вкладки не создают двойной учёт минут.
    Дата первого завершения, минуты, предмет и название при повторе не меняются.
    """
    statement = insert(LearningCompletion).values(
        user_id=user_id,
        kind=kind,
        item_id=item_id,
        subject_id=subject_id,
        title=title[:300],
        minutes=minutes,
        correct=correct,
        total=total,
        attempts=1,
        completed_at=now,
        updated_at=now,
    )
    _ = await db.execute(
        statement.on_conflict_do_update(
            index_elements=[
                LearningCompletion.user_id,
                LearningCompletion.kind,
                LearningCompletion.item_id,
            ],
            set_={
                "correct": statement.excluded.correct,
                "total": statement.excluded.total,
                "attempts": LearningCompletion.attempts + 1,
                "updated_at": statement.excluded.updated_at,
            },
        )
    )
