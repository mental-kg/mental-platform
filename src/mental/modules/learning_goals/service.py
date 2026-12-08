"""Логика целей ученика: чтение, замена целиком с версией, оповещение «цели изменились».

- Целей нет — все поля пусты, версия 0; строка появляется при первом `PUT`.
- `PUT` заменяет цели целиком. Устаревшая версия — 409, цели не меняются. Повтор тех же
  значений (двойной клик, вторая вкладка с тем же вводом) — не конфликт: 200 без новой версии.
- Дата экзамена не в прошлом по Бишкеку, иначе 422 `goals_invalid_date`.
- После принятой правки вызываются подписчики `goals_changed` в той же транзакции: если
  подписчик (будущий планировщик) упадёт, цели тоже не сохранятся — план и цели не разойдутся.
"""

import uuid
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.errors import AppError
from mental.core.hooks import Hooks
from mental.db.tx import bounded_locks
from mental.modules.learning_goals.models import LearningGoal
from mental.modules.learning_goals.rules import NOTICE, SUBJECT_CODES
from mental.modules.learning_goals.schemas import GoalsIn, GoalsOut, TargetScoreRange


@dataclass(frozen=True, slots=True)
class Goals:
    """Цели ученика для других модулей (планировщик). Пустые значения — «не задано»."""

    main_target_score: int | None = None
    subject_targets: Mapping[str, int] = field(default_factory=dict[str, int])
    exam_date: date | None = None
    daily_minutes: int | None = None
    revision: int = 0
    updated_at: datetime | None = None
    main_target_score_range: TargetScoreRange | None = None

    def same_values(self, other: "Goals") -> bool:
        """Совпадают ли сами цели (без версии и времени)."""
        return (
            self.main_target_score == other.main_target_score
            and self.main_target_score_range == other.main_target_score_range
            and dict(self.subject_targets) == dict(other.subject_targets)
            and self.exam_date == other.exam_date
            and self.daily_minutes == other.daily_minutes
        )


# Подписчики «цели изменились»: (db, user_id, было, стало). Работают в транзакции запроса и
# не делают commit сами.
goals_changed = Hooks[AsyncSession, uuid.UUID, Goals, Goals]()


def version_conflict() -> AppError:
    return AppError(
        "goals_version_conflict", "Цели уже изменились. Обновите их и сохраните снова", 409
    )


def invalid_date() -> AppError:
    return AppError("goals_invalid_date", "Дата экзамена уже прошла", 422)


def _ordered(targets: Mapping[str, int]) -> dict[str, int]:
    """Предметы в порядке справочника: одинаковые цели хранятся и отдаются одинаково."""
    return {code: targets[code] for code in SUBJECT_CODES if code in targets}


def _from_row(row: LearningGoal | None) -> Goals:
    if row is None:
        return Goals()
    return Goals(
        main_target_score=row.main_target_score,
        main_target_score_range=row.main_target_score_range,
        subject_targets=_ordered(row.subject_targets),
        exam_date=row.exam_date,
        daily_minutes=row.daily_minutes,
        revision=row.revision,
        updated_at=row.updated_at if row.revision > 0 else None,
    )


def to_out(goals: Goals) -> GoalsOut:
    return GoalsOut(
        revision=goals.revision,
        mainTargetScore=goals.main_target_score,
        mainTargetScoreRange=goals.main_target_score_range,
        subjectTargets=dict(goals.subject_targets),  # pyright: ignore[reportArgumentType] - коды проверены при записи
        examDate=goals.exam_date,
        dailyMinutes=goals.daily_minutes,
        updatedAt=goals.updated_at,
        notice=NOTICE,
    )


async def get_goals(db: AsyncSession, user_id: uuid.UUID) -> Goals:
    """Цели ученика для планировщика и экранов. Целей нет — пустые значения, версия 0."""
    row = await db.scalar(select(LearningGoal).where(LearningGoal.user_id == user_id))
    return _from_row(row)


async def _locked_row(db: AsyncSession, user_id: uuid.UUID) -> LearningGoal:
    """Строка целей под блокировкой; при первой записи создаётся пустой (версия 0).

    INSERT … ON CONFLICT DO NOTHING: два первых сохранения из разных вкладок не падают на
    ключе, а выстраиваются в очередь на блокировке и сверяют версию.
    """
    async with bounded_locks(db):
        _ = await db.execute(
            insert(LearningGoal)
            .values(user_id=user_id, subject_targets={}, revision=0)
            .on_conflict_do_nothing(index_elements=[LearningGoal.user_id])
        )
        row = await db.scalar(
            select(LearningGoal)
            .where(LearningGoal.user_id == user_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    if row is None:  # pragma: no cover — строка только что вставлена или уже была
        raise AppError("busy", "Сервис занят, попробуйте позже", 503)
    return row


async def lock_goals(db: AsyncSession, user_id: uuid.UUID) -> Goals:
    """Текущие цели под блокировкой до конца транзакции (строка создаётся пустой).

    Для правки из экрана, у которого нет `revision` (профиль платформы): версию берут отсюда и
    передают в `replace_goals` той же транзакцией, поэтому параллельная правка не потеряется.
    """
    return _from_row(await _locked_row(db, user_id))


async def replace_goals(
    db: AsyncSession, user_id: uuid.UUID, body: GoalsIn, today: date
) -> GoalsOut:
    """Замена целей целиком. `today` — сегодня по Бишкеку (для проверки даты экзамена).

    Прошедшую дату нельзя поставить, но уже сохранённую можно прислать как есть: иначе после
    экзамена ученик не смог бы поменять даже время в день.
    """
    row = await _locked_row(db, user_id)
    target_range = body.mainTargetScoreRange
    if "mainTargetScoreRange" not in body.model_fields_set:
        target_range = (
            row.main_target_score_range
            if body.mainTargetScore == row.main_target_score
            else None
        )
    wanted = Goals(
        main_target_score=body.mainTargetScore,
        main_target_score_range=target_range,
        subject_targets=_ordered({str(code): score for code, score in body.subjectTargets.items()}),
        exam_date=body.examDate,
        daily_minutes=body.dailyMinutes,
    )
    if body.examDate is not None and body.examDate < today and body.examDate != row.exam_date:
        raise invalid_date()
    before = _from_row(row)
    if before.same_values(wanted):
        # Те же цели уже сохранены: повтор не конфликт и не новая версия.
        return to_out(before)
    if body.revision != row.revision:
        raise version_conflict()
    row.main_target_score = wanted.main_target_score
    row.main_target_score_range = wanted.main_target_score_range
    row.subject_targets = dict(wanted.subject_targets)
    row.exam_date = wanted.exam_date
    row.daily_minutes = wanted.daily_minutes
    row.revision += 1
    await db.flush()
    await db.refresh(row)
    after = _from_row(row)
    await goals_changed.run(db, user_id, before, after)
    # Без commit: фиксирует вызывающий (роутер целей, профиль платформы в learning).
    return to_out(after)
