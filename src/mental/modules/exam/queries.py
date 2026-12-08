"""Чтение пробника для других модулей. Чужие модули не строят запросы по таблицам exam_*,
а зовут функции отсюда: так экзамен знает, что и кому он отдаёт, и переименование колонки
ломает тест здесь, а не тихо — отправку заявок в CRM.

Читают: `trial` (этапы заявки по попыткам), `learning` (история, минуты, последний пробник),
`saved` (подписи сохранённых вопросов), `knowledge` (ответы завершённых пробников по темам).
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Literal

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.errors import AppError
from mental.modules.accounts.owner import OwnerRef
from mental.modules.exam.content import SHORT_EXAM_ID
from mental.modules.exam.models import (
    ExamAnswerEvent,
    ExamAttempt,
    ExamAttemptAnswer,
    ExamAttemptSection,
    ExamQuestionVersion,
    ExamResult,
    ExamVersion,
)
from mental.modules.exam.owner import OwnerKind


@dataclass(frozen=True, slots=True)
class AttemptSummary:
    """Попытка без содержимого: состояние, время и балл итога (если он есть)."""

    id: uuid.UUID
    status: str
    started_at: datetime
    completed_at: datetime | None
    points: int | None


async def attempt_summaries(
    session: AsyncSession,
    owners: Sequence[tuple[OwnerKind, uuid.UUID]],
    *,
    started_from: datetime,
    started_before: datetime | None = None,
) -> list[AttemptSummary]:
    """Попытки любого из владельцев, начатые в окне [started_from, started_before), по времени."""
    if not owners:
        return []
    owner_filter = or_(
        *(and_(ExamAttempt.owner_kind == kind, ExamAttempt.owner_id == oid) for kind, oid in owners)
    )
    window: list[Any] = [ExamAttempt.started_at >= started_from]
    if started_before is not None:
        window.append(ExamAttempt.started_at < started_before)
    rows = await session.execute(
        select(
            ExamAttempt.id,
            ExamAttempt.status,
            ExamAttempt.started_at,
            ExamAttempt.completed_at,
            ExamResult.points,
        )
        .outerjoin(ExamResult, ExamResult.attempt_id == ExamAttempt.id)
        .where(owner_filter, *window)
        .order_by(ExamAttempt.started_at)
    )
    return [
        AttemptSummary(
            id=row.id,
            status=row.status,
            started_at=row.started_at,
            completed_at=row.completed_at,
            points=row.points,
        )
        for row in rows.all()
    ]


@dataclass(frozen=True, slots=True)
class CompletedExam:
    """Завершённый пробник пользователя: балл, разделы итога (как записаны) и название варианта."""

    attempt_id: uuid.UUID
    completed_at: datetime
    points: int
    sections: Any
    title: str
    variant: Literal["short", "full"] = "full"


async def completed_exams(session: AsyncSession, user_id: uuid.UUID) -> list[CompletedExam]:
    """Завершённые пробники пользователя с итогом, новые первыми."""
    rows = await session.execute(
        select(
            ExamAttempt.id,
            ExamAttempt.completed_at,
            ExamResult.points,
            ExamResult.sections,
            ExamVersion.title,
            ExamVersion.exam_id,
        )
        .join(ExamResult, ExamResult.attempt_id == ExamAttempt.id)
        .join(ExamVersion, ExamVersion.id == ExamAttempt.exam_version_id)
        .where(
            ExamAttempt.owner_kind == "user",
            ExamAttempt.owner_id == user_id,
            ExamAttempt.completed_at.is_not(None),
        )
        .order_by(ExamAttempt.completed_at.desc(), ExamAttempt.id.desc())
    )
    return [
        CompletedExam(
            attempt_id=row.id,
            completed_at=row.completed_at,
            points=row.points,
            sections=row.sections,
            title=row.title,
            variant="short" if row.exam_id == SHORT_EXAM_ID else "full",
        )
        for row in rows.all()
        if row.completed_at is not None
    ]


@dataclass(frozen=True, slots=True)
class Span:
    """Начало и конец попытки или раздела; `reason` — причина завершения (timeout и т.п.)."""

    attempt_id: uuid.UUID
    started_at: datetime | None
    completed_at: datetime | None
    reason: str | None


@dataclass(frozen=True, slots=True)
class ExamTimeline:
    """Время по всем попыткам пользователя (и незаконченным): попытки, разделы, ответы."""

    attempts: list[Span]
    sections: list[Span]
    answers: list[tuple[uuid.UUID, datetime]]


async def exam_timeline(session: AsyncSession, user_id: uuid.UUID) -> ExamTimeline:
    attempts = [
        Span(row.id, row.started_at, row.completed_at, row.completion_reason)
        for row in await session.execute(
            select(
                ExamAttempt.id,
                ExamAttempt.started_at,
                ExamAttempt.completed_at,
                ExamAttempt.completion_reason,
            ).where(ExamAttempt.owner_kind == "user", ExamAttempt.owner_id == user_id)
        )
    ]
    if not attempts:
        return ExamTimeline([], [], [])
    ids = [item.attempt_id for item in attempts]
    sections = [
        Span(row.attempt_id, row.started_at, row.completed_at, row.completion_reason)
        for row in await session.execute(
            select(
                ExamAttemptSection.attempt_id,
                ExamAttemptSection.started_at,
                ExamAttemptSection.completed_at,
                ExamAttemptSection.completion_reason,
            ).where(ExamAttemptSection.attempt_id.in_(ids))
        )
    ]
    answers = [
        (row.attempt_id, row.answered_at)
        for row in await session.execute(
            select(ExamAnswerEvent.attempt_id, ExamAnswerEvent.answered_at).where(
                ExamAnswerEvent.attempt_id.in_(ids)
            )
        )
    ]
    return ExamTimeline(attempts, sections, answers)


@dataclass(frozen=True, slots=True)
class QuestionLabel:
    section_id: str
    topic: str | None


async def published_question_labels(
    session: AsyncSession, question_ids: Sequence[str]
) -> dict[str, QuestionLabel]:
    """Раздел и тема вопросов по свежей опубликованной (или снятой) версии (вопрос бывает в
    нескольких)."""
    rows = await session.execute(
        select(
            ExamQuestionVersion.question_id,
            ExamQuestionVersion.section_id,
            ExamQuestionVersion.topic,
        )
        .join(ExamVersion, ExamVersion.id == ExamQuestionVersion.version_id)
        .where(
            ExamQuestionVersion.question_id.in_(question_ids),
            # Снятая с выдачи версия (прежний набор вариантов) тоже даёт подпись вопроса.
            ExamVersion.status.in_(("published", "retired")),
        )
        .order_by(
            (ExamVersion.status == "published").desc(),
            ExamVersion.published_at.desc().nulls_last(),
            ExamVersion.created_at.desc(),
        )
    )
    out: dict[str, QuestionLabel] = {}
    for row in rows:
        _ = out.setdefault(row.question_id, QuestionLabel(row.section_id, row.topic))
    return out


@dataclass(frozen=True, slots=True)
class AnsweredQuestion:
    """Ответ завершённого пробника: раздел и тема вопроса, верно ли, когда завершён пробник."""

    attempt_id: uuid.UUID
    version_id: uuid.UUID
    question_id: str
    section_id: str
    topic: str
    correct: bool
    completed_at: datetime
    accepted_at: datetime
    event_id: int | None


async def answered_questions(session: AsyncSession, user_id: uuid.UUID) -> list[AnsweredQuestion]:
    """Ответы всех завершённых пробников пользователя (итоговый ответ на вопрос), по времени.

    Попытки гостя после регистрации принадлежат пользователю (exam/transfer.py) и попадают
    сюда сами. Вопросы без ответа не возвращаются: пропуск — не ответ.
    """
    rows = await session.execute(
        select(
            ExamAttempt.id,
            ExamAttempt.exam_version_id,
            ExamAttempt.completed_at,
            ExamAttemptAnswer.question_id,
            ExamAttemptAnswer.option_id,
            ExamAttemptAnswer.accepted_at,
            ExamAnswerEvent.id.label("event_id"),
            ExamQuestionVersion.section_id,
            ExamQuestionVersion.topic,
            ExamQuestionVersion.correct_option_id,
        )
        .join(ExamAttemptAnswer, ExamAttemptAnswer.attempt_id == ExamAttempt.id)
        .join(
            ExamQuestionVersion,
            and_(
                ExamQuestionVersion.version_id == ExamAttempt.exam_version_id,
                ExamQuestionVersion.question_id == ExamAttemptAnswer.question_id,
            ),
        )
        .outerjoin(
            ExamAnswerEvent,
            and_(
                ExamAnswerEvent.attempt_id == ExamAttemptAnswer.attempt_id,
                ExamAnswerEvent.question_id == ExamAttemptAnswer.question_id,
                ExamAnswerEvent.sequence == ExamAttemptAnswer.sequence,
                ExamAnswerEvent.kind == "accepted",
            ),
        )
        .where(
            ExamAttempt.owner_kind == "user",
            ExamAttempt.owner_id == user_id,
            ExamAttempt.status == "completed",
            ExamAttempt.completed_at.is_not(None),
        )
        .order_by(ExamAttempt.completed_at, ExamAttempt.id, ExamAttemptAnswer.question_id)
    )
    return [
        AnsweredQuestion(
            attempt_id=row.id,
            version_id=row.exam_version_id,
            question_id=row.question_id,
            section_id=row.section_id,
            topic=row.topic,
            correct=row.option_id == row.correct_option_id,
            completed_at=row.completed_at,
            accepted_at=row.accepted_at,
            event_id=row.event_id,
        )
        for row in rows.all()
        if row.completed_at is not None
    ]


async def check_consultation_attempt(
    db: AsyncSession, owner: OwnerRef, attempt_id: uuid.UUID
) -> None:
    """Only a completed short attempt belonging to the questionnaire owner can be linked."""
    found = await db.scalar(
        select(ExamAttempt.id).where(
            ExamAttempt.id == attempt_id,
            ExamAttempt.owner_kind == owner.kind,
            ExamAttempt.owner_id == owner.id,
            ExamAttempt.exam_id == SHORT_EXAM_ID,
            ExamAttempt.status == "completed",
        )
    )
    if found is None:
        raise AppError(
            "consultation_attempt_unavailable", "Завершённая диагностика не найдена", 422
        )


async def activity_revision(
    session: AsyncSession, user_id: uuid.UUID
) -> tuple[int, datetime | None, int | None]:
    """Версия попыток и принятых ответов для сводки прогресса."""
    row = (
        await session.execute(
            select(
                func.count(func.distinct(ExamAttempt.id)),
                func.max(ExamAttempt.completed_at),
                func.sum(ExamAttemptAnswer.sequence),
            )
            .outerjoin(ExamAttemptAnswer, ExamAttemptAnswer.attempt_id == ExamAttempt.id)
            .where(ExamAttempt.owner_kind == "user", ExamAttempt.owner_id == user_id)
        )
    ).one()
    return row[0], row[1], row[2]
