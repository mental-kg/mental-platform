"""Логика «Обучения»: сводка, профиль, завершение занятия, прогресс и история.

Всё считается из уже существующих данных (см. `__init__.py`). Чего на бекенде нет — уроков с
вопросами, учебной практики, целей до слияния `learning_goals` — отдаётся пустым или по
умолчанию, без выдуманных значений.

Минуты — реальное время занятий по отметкам действий (ответы, разделы, завершения) с потолком
на один шаг: см. `timing.py`. У задания плана и урока, сданных одной отправкой, — не больше
заданной длительности, засчитываются один раз, в день первого завершения.
"""

import uuid
from collections import defaultdict
from collections.abc import Collection
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.clock import KG_TZ, local_today
from mental.core.errors import AppError
from mental.mathcheck import AnswerValue, MathInputError, typed
from mental.modules.accounts.deps import Ctx
from mental.modules.accounts.models import AccountUser
from mental.modules.accounts.profile import ProfilePatch, profile_view, update_profile
from mental.modules.bank import service as bank
from mental.modules.courses import service as courses_service
from mental.modules.exam.queries import CompletedExam, completed_exams, exam_timeline
from mental.modules.exam.scoring import MAXIMUM_POINTS
from mental.modules.knowledge.mapping import skills_in_activity
from mental.modules.knowledge.records import Answered, record_answers
from mental.modules.learning.catalog import EXAM_SECTIONS, SUBJECTS, SubjectId, plan_subject
from mental.modules.learning.models import LearningCompletion
from mental.modules.learning.records import record_completion
from mental.modules.learning.schemas import (
    Grade,
    HistoryInclude,
    HistoryKind,
    Kind,
    LearningAccuracyOut,
    LearningCompleteIn,
    LearningCompletionOut,
    LearningDayOut,
    LearningExplanationOut,
    LearningHistoryEntryOut,
    LearningHistoryItemOut,
    LearningHistoryOut,
    LearningHomeworkOut,
    LearningLastTestOut,
    LearningOptionOut,
    LearningOverviewOut,
    LearningPracticeOut,
    LearningProfileIn,
    LearningProfileOut,
    LearningProgressDayOut,
    LearningProgressOut,
    LearningQuestionOut,
    LearningStreakOut,
    LearningSubjectOut,
    LearningSubjectProgressOut,
    LearningTestSectionOut,
)
from mental.modules.learning.timing import STEP_CAP, ZERO, Mark, Tally, bulk_cap, tally
from mental.modules.learning_goals import service as goals_service
from mental.modules.learning_goals.schemas import GoalsIn
from mental.modules.practice import service as practice_service
from mental.modules.practice.catalog import get_set as practice_get_set
from mental.modules.study_plan import service as plan_service
from mental.modules.study_plan.content import Task, load_content

WINDOW_DAYS = 7
HISTORY_LIMIT = 200
FALLBACK_NAME = "Ученик"
# Цель не задана (в схеме фронтенда поля обязательны): балл — нижняя граница шкалы целей,
# минуты — как в демонстрационном профиле фронтенда. Не данные ученика: см. `goalsSet`.
DEFAULT_TARGET_SCORE = 110
DEFAULT_DAILY_MINUTES = 30


def activity_not_found() -> AppError:
    return AppError("learning_activity_not_found", "Занятие не найдено", 404)


def answers_required() -> AppError:
    return AppError(
        "learning_answers_required", "Ответьте на все вопросы занятия вариантами из списка", 422
    )


# ----- профиль -------------------------------------------------------------------------------


def _grade_out(grade: int | None) -> Grade:
    if grade == 9:  # noqa: PLR2004 - классы из контракта фронтенда
        return "9"
    if grade == 10:  # noqa: PLR2004
        return "10"
    return "11"


def _name_out(name: object) -> str:
    """Имя для схемы фронтенда (2–60 знаков). Нет имени или короче 2 — «Ученик»."""
    if not isinstance(name, str) or len(name.strip()) < 2:  # noqa: PLR2004
        return FALLBACK_NAME
    return name.strip()[:60]


async def profile(ctx: Ctx, user: AccountUser) -> LearningProfileOut:
    view = profile_view(ctx, user)
    goals = await goals_service.get_goals(ctx.db, user.id)
    phone = view["phone"]
    return LearningProfileOut(
        name=_name_out(view["name"]),
        grade=_grade_out(user.grade),
        targetScore=goals.main_target_score or DEFAULT_TARGET_SCORE,
        dailyMinutes=goals.daily_minutes or DEFAULT_DAILY_MINUTES,
        phone=phone if isinstance(phone, str) else "",
    )


async def update(ctx: Ctx, user: AccountUser, body: LearningProfileIn) -> LearningProfileOut:
    """Имя и класс — в профиль аккаунта; балл и минуты — через сервис целей. Одна транзакция.

    У фронтенда нет версии целей: берём текущую под блокировкой строки целей и меняем только
    балл и минуты, предметы и дату экзамена оставляем как были. Сервис целей сам сверяет
    версию, не создаёт новую при тех же значениях и вызывает подписчиков `goals_changed`.
    `graduate` в аккаунт не записать (класс 1–11): класс не меняется.
    """
    grade = None if body.grade == "graduate" else int(body.grade)
    await update_profile(ctx, user, ProfilePatch(name=body.name, grade=grade))
    current = await goals_service.lock_goals(ctx.db, user.id)
    wanted = GoalsIn.model_validate(
        {
            "revision": current.revision,
            "mainTargetScore": body.targetScore,
            "subjectTargets": dict(current.subject_targets),
            "examDate": current.exam_date,
            "dailyMinutes": body.dailyMinutes,
        }
    )
    # Имя, класс и цели — одна транзакция: фиксирует роутер.
    _ = await goals_service.replace_goals(ctx.db, user.id, wanted, local_today(ctx.runtime.now()))
    return await profile(ctx, user)


# ----- события -------------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Done:
    """Завершённое занятие: из своей таблицы, попытка практики или пробник.

    `key` — id записи истории: `kind:itemId` (контракт фронтенда); у отдельных попыток практики
    в `GET /learning/history` — `practice:<набор>:<попытка>`, у пробника — `exam:<попытка>`.
    `subject_id` у пробника None (в нём все предметы), `total` у теории 0 (вопросов нет).
    """

    key: str
    kind: HistoryKind
    subject_id: str | None
    title: str
    correct: int
    total: int
    minutes: int
    at: datetime


async def _completions(db: AsyncSession, user_id: uuid.UUID) -> list[LearningCompletion]:
    rows = await db.execute(
        select(LearningCompletion)
        .where(LearningCompletion.user_id == user_id)
        .order_by(
            LearningCompletion.completed_at.desc(),
            LearningCompletion.kind,
            LearningCompletion.item_id,
        )
    )
    return list(rows.scalars().all())


def _exam_cap(reason: str | None) -> timedelta:
    """Завершение по таймеру — не действие ученика: время до него не засчитывается."""
    return ZERO if reason == "timeout" else STEP_CAP


async def _exam_marks(db: AsyncSession, user_id: uuid.UUID) -> list[Mark]:
    """Отметки пробников (и незаконченных): начало, разделы, каждый ответ, завершение."""
    timeline = await exam_timeline(db, user_id)
    marks: list[Mark] = []
    for attempt in timeline.attempts:
        key = f"exam:{attempt.attempt_id}"
        if attempt.started_at is not None:
            marks.append(Mark(attempt.started_at, key, ZERO))
        if attempt.completed_at is not None:
            marks.append(Mark(attempt.completed_at, key, _exam_cap(attempt.reason)))
    for section in timeline.sections:
        key = f"exam:{section.attempt_id}"
        if section.started_at is not None:
            marks.append(Mark(section.started_at, key, STEP_CAP))
        if section.completed_at is not None:
            marks.append(Mark(section.completed_at, key, _exam_cap(section.reason)))
    marks.extend(
        Mark(answered_at, f"exam:{attempt_id}", STEP_CAP)
        for attempt_id, answered_at in timeline.answers
    )
    return marks


def _practice_marks(attempts: list[practice_service.AttemptTimes]) -> list[Mark]:
    """Отметки попыток практики: начало, ответы (одновременные — одной отправкой), завершение."""
    marks: list[Mark] = []
    for attempt in attempts:
        key = f"practice:{attempt.set_id}:{attempt.attempt_id}"
        if attempt.answered and attempt.started_at < min(attempt.answered):
            marks.append(Mark(attempt.started_at, key, ZERO))
        groups: dict[datetime, int] = defaultdict(int)
        for moment in attempt.answered:
            groups[moment] += 1
        for moment, count in groups.items():
            cap = STEP_CAP if count == 1 else bulk_cap(count, attempt.minutes)
            marks.append(Mark(moment, key, cap))
        if attempt.finished_at is not None:
            marks.append(Mark(attempt.finished_at, key, STEP_CAP))
    return marks


def _completion_marks(completions: list[LearningCompletion]) -> list[Mark]:
    """Сдача задания плана или урока — все ответы разом, начала сервер не видит: потолок —
    заданная длительность (и не больше шага на вопрос). Засчитывается первое завершение."""
    return [
        Mark(
            item.completed_at,
            f"{item.kind}:{item.item_id}",
            bulk_cap(item.total, item.minutes),
        )
        for item in completions
    ]


@dataclass(frozen=True, slots=True)
class Facts:
    """Всё, из чего считаются история, минуты и серия ученика."""

    completions: list[LearningCompletion]
    practice: list[practice_service.HistoryEntry]
    exams: list[CompletedExam]
    time: Tally

    def done(self) -> list[Done]:
        """Все завершённые занятия, новые первыми: задания и уроки (с теорией), каждая попытка
        практики, пробники. Минуты — реальное время занятия (см. `timing`)."""
        out = [
            Done(
                key=(key := f"{item.kind}:{item.item_id}"),
                kind=_kind(item.kind),
                subject_id=item.subject_id,
                title=item.title,
                correct=item.correct,
                total=item.total,
                minutes=self.time.item_minutes(key),
                at=item.completed_at,
            )
            for item in self.completions
        ]
        out.extend(
            Done(
                key=(key := f"practice:{entry.set_id}:{entry.attempt_id}"),
                kind="practice",
                subject_id=entry.subject_id,
                title=entry.title,
                correct=entry.correct,
                total=entry.total,
                minutes=self.time.item_minutes(key),
                at=entry.finished_at,
            )
            for entry in self.practice
            if entry.total > 0
        )
        for row in self.exams:
            sections = exam_sections(row.sections)
            key = f"exam:{row.attempt_id}"
            out.append(
                Done(
                    key=key,
                    kind="exam",
                    subject_id=None,
                    title=row.title,
                    correct=sum(section.correct for section in sections),
                    total=sum(section.total for section in sections),
                    minutes=self.time.item_minutes(key),
                    at=row.completed_at,
                )
            )
        out.sort(key=lambda item: (item.at, item.key), reverse=True)
        return out

    def scored(self) -> list[Done]:
        """Занятия с вопросами (без пробников и теории): точность и прежний формат истории."""
        return [item for item in self.done() if item.kind != "exam" and item.total > 0]


async def _facts(db: AsyncSession, user_id: uuid.UUID) -> Facts:
    completions = await _completions(db, user_id)
    timing = await _activity_tally(db, user_id, completions)
    return Facts(
        completions=completions,
        practice=await practice_service.history(db, user_id),
        exams=await completed_exams(db, user_id),
        time=timing,
    )


async def progress_records(
    db: AsyncSession, user_id: uuid.UUID
) -> tuple[list[Done], list[CompletedExam]]:
    facts = await _facts(db, user_id)
    return facts.done(), facts.exams


async def _activity_tally(
    db: AsyncSession,
    user_id: uuid.UUID,
    completions: list[LearningCompletion],
) -> Tally:
    marks = _completion_marks(completions)
    marks += _practice_marks(await practice_service.attempt_times(db, user_id))
    marks += await _exam_marks(db, user_id)
    return tally(marks, _day)


async def activity_days(db: AsyncSession, user_id: uuid.UUID) -> set[date]:
    """Даты прежней серии для переноса в обучение v2."""
    return (await _activity_tally(db, user_id, await _completions(db, user_id))).active_days


def _day(moment: datetime) -> date:
    return moment.astimezone(KG_TZ).date()


def _window(today: date) -> list[date]:
    return [today - timedelta(days=offset) for offset in range(WINDOW_DAYS - 1, -1, -1)]


def streak(active_days: set[date], today: date) -> LearningStreakOut:
    """Серия как `studyStreak` фронтенда: сегодня не занимался — считаем от вчера."""
    cursor = today if today in active_days else today - timedelta(days=1)
    current = 0
    while cursor in active_days:
        current += 1
        cursor -= timedelta(days=1)
    best = 0
    run = 0
    previous: date | None = None
    for day in sorted(active_days):
        run = run + 1 if previous is not None and day - previous == timedelta(days=1) else 1
        best = max(best, run)
        previous = day
    return LearningStreakOut(current=current, best=best, activeToday=today in active_days)


# ----- сводка --------------------------------------------------------------------------------


def _ort_subject(value: str) -> SubjectId | None:
    for subject, _ in SUBJECTS:
        if subject == value:
            return subject
    return None


def _history_item(item: Done, key: str | None = None) -> LearningHistoryItemOut | None:
    """Запись сводки (строгий формат фронтенда): только занятия с вопросами и предметом ОРТ."""
    subject = _ort_subject(item.subject_id or "")
    if subject is None or item.kind == "exam" or item.total == 0:
        return None  # предметные тесты практики (физика и т.п.) — не предметы ОРТ
    return LearningHistoryItemOut(
        id=key or item.key,
        kind=item.kind,
        title=item.title,
        subjectId=subject,
        correct=item.correct,
        total=item.total,
        completedAt=_utc(item.at),
        minutes=item.minutes,
    )


def _history_entry(item: Done) -> LearningHistoryEntryOut | None:
    """Запись `GET /learning/history`: пробник без предмета, теория с `total` = 0."""
    subject = None if item.subject_id is None else _ort_subject(item.subject_id)
    if subject is None and item.kind != "exam":
        return None  # предметные тесты практики (физика и т.п.) — не предметы ОРТ
    return LearningHistoryEntryOut(
        id=item.key,
        kind=item.kind,
        title=item.title,
        subjectId=subject,
        correct=item.correct,
        total=item.total,
        completedAt=_utc(item.at),
        minutes=item.minutes,
    )


def _utc(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _overview_history(done: list[Done]) -> list[LearningHistoryItemOut]:
    """Одна запись на занятие (`kind:itemId`, как ждёт фронтенд): у практики — последняя попытка."""
    out: list[LearningHistoryItemOut] = []
    seen: set[str] = set()
    for item in done:  # новые первыми
        key = item.key
        if item.kind == "practice":
            key = ":".join(item.key.split(":")[:2])
        if key in seen:
            continue
        entry = _history_item(item, key)
        if entry is not None:
            seen.add(key)
            out.append(entry)
    return out[:HISTORY_LIMIT]


def _kind(value: str) -> Kind:
    if value == "lesson":
        return "lesson"
    if value == "practice":
        return "practice"
    return "homework"


class _StoredSection(BaseModel):
    """Раздел из `exam_result.sections` (пишет `exam.scoring.score_questions`)."""

    model_config = ConfigDict(extra="ignore")

    section_id: str
    correct: int = Field(default=0, ge=0)
    total: int = Field(default=0, ge=0)


_SECTIONS = TypeAdapter(list[_StoredSection])


def exam_sections(raw: object) -> list[_StoredSection]:
    """Разделы итога. Неожиданный формат старой записи — без разделов, а не ошибка 500."""
    try:
        return _SECTIONS.validate_python(raw)
    except ValidationError:
        return []


def _last_test(exams: list[CompletedExam]) -> LearningLastTestOut | None:
    if not exams:
        return None
    result = exams[0]
    correct: dict[SubjectId, int] = defaultdict(int)
    total: dict[SubjectId, int] = defaultdict(int)
    for section in exam_sections(result.sections):
        subject = EXAM_SECTIONS.get(section.section_id)
        if subject is None:
            continue
        correct[subject] += section.correct
        total[subject] += section.total
    return LearningLastTestOut(
        score=max(0, min(MAXIMUM_POINTS, result.points)),
        maxScore=245,
        sections=[
            LearningTestSectionOut(
                subjectId=subject, correct=correct[subject], total=total[subject]
            )
            for subject, _ in SUBJECTS
            if total[subject] > 0
        ],
    )


def _homework(task: Task, due: date, done: bool) -> LearningHomeworkOut:
    return LearningHomeworkOut(
        id=task.id,
        subjectId=plan_subject(task.subject),
        title=task.title,
        minutes=task.minutes,
        questions=[
            LearningQuestionOut(
                id=question.id,
                prompt=question.prompt,
                options=[
                    LearningOptionOut(id=option.id, text=option.text) for option in question.options
                ],
            )
            for question in task.questions
        ],
        description=task.body,
        dueDate=due.isoformat(),
        completed=done,
    )


def _choice_only(task: Task) -> bool:
    """Экран домашних заданий показывает только вопросы с вариантами (формат фронтенда);
    задания со вписанным ответом отвечаются в «Моём плане»."""
    return all(question.kind == "choice" for question in task.questions)


def _practice_out(item: practice_service.LearningPracticeSet) -> LearningPracticeOut | None:
    subject = _ort_subject(item.subject_id)
    if subject is None or not item.questions:
        return None
    return LearningPracticeOut(
        id=item.id,
        subjectId=subject,
        title=item.title,
        minutes=item.minutes,
        questions=[
            LearningQuestionOut(
                id=question.id,
                prompt=question.prompt,
                options=[LearningOptionOut(id=o.id, text=o.text) for o in question.options],
            )
            for question in item.questions
        ],
    )


async def overview(ctx: Ctx, user: AccountUser) -> LearningOverviewOut:
    """Сводка ученика. Первое обращение фиксирует день отсчёта «Моего плана» (как его GET).
    Попытки практики не создаются: вопросы следующей попытки показываются без записи.
    """
    now = ctx.runtime.now()
    today = local_today(now)
    state = await plan_service.load_state(ctx.db, user.id, today, lock=False)
    content = load_content()
    homework = [
        _homework(
            task, state.anchor + timedelta(days=task.day), plan_service.is_done(state, task.id)
        )
        for task in content.tasks
        if task.questions and _choice_only(task)
    ]
    practice = [
        out
        for item in await practice_service.overview_sets(ctx.db, user.id)
        if (out := _practice_out(item)) is not None
    ]
    facts = await _facts(ctx.db, user.id)
    out = LearningOverviewOut(
        profile=await profile(ctx, user),
        subjects=[LearningSubjectOut(id=subject, name=name) for subject, name in SUBJECTS],
        lessons=[],
        homework=homework,
        practice=practice,
        history=_overview_history(facts.scored()),
        lastTest=_last_test(facts.exams) or LearningLastTestOut(score=0, maxScore=245, sections=[]),
        activity=[
            LearningDayOut(date=day.isoformat(), minutes=facts.time.day_minutes(day))
            for day in _window(today)
        ],
    )
    return out


# ----- завершение ----------------------------------------------------------------------------


async def complete(ctx: Ctx, user: AccountUser, body: LearningCompleteIn) -> LearningCompletionOut:
    """Ответы на занятие: задание «Моего плана», набор практики или занятие курса."""
    if body.kind == "homework":
        out = await _complete_homework(ctx, user, body)
    elif body.kind == "practice":
        out = await _complete_practice(ctx, user, body)
    else:
        out = await _complete_lesson(ctx, user, body)
    return out


class _Once:
    """Учёт попыток для `bank.submit_answer`: ответ занятия один, банк сразу раскрывает разбор."""

    async def register(self, owner_key: str, item_id: str, max_attempts: int) -> int:
        del owner_key, item_id, max_attempts
        return 1


async def _complete_lesson(
    ctx: Ctx, user: AccountUser, body: LearningCompleteIn
) -> LearningCompletionOut:
    """Занятие курса (`itemId` = id занятия из `GET /courses/{id}`): ответы на его вопросы.

    Вопросы — те же, что ученик видит в `GET /lessons/{id}` (выбор детерминирован). Проверка и
    разбор — банк: объяснение выбранного варианта (`why`), нет его — общий разбор. Пишется
    завершение `lesson` (история, минуты, «уроки пройдено» в прогрессе и CRM); повтор заменяет
    результат, как у заданий плана. Занятие без вопросов (в банке нет заданий по темам) — 404.
    """
    found = await courses_service.lesson_questions(ctx.db, user.id, body.itemId)
    if found is None or not found.items:
        raise activity_not_found()
    subject = _ort_subject(found.course.subject)
    if subject is None:  # pragma: no cover — курсы есть только по предметам ОРТ
        raise activity_not_found()
    items = {item.id: item for item in found.items}
    if set(body.answers) != set(items) or any(
        item.answer_kind is None
        and not _is_option(body.answers[item_id], {option.id for option in item.options})
        for item_id, item in items.items()
    ):
        raise answers_required()
    explanations: list[LearningExplanationOut] = []
    answered: list[Answered] = []
    correct = 0
    for item in found.items:
        answer = body.answers[item.id]
        skills = skills_in_activity(found.activity.skills, item.section, item.topic)
        if item.answer_kind == "input":
            typed_result = await _lesson_input(ctx, item.id, answer)
            correct += int(typed_result.is_correct)
            answered.append(Answered(item.id, skills, typed_result.is_correct))
            explanations.append(typed_result.explanation)
            continue
        if not isinstance(answer, str):  # pragma: no cover — проверено выше
            raise answers_required()
        try:
            graded = await bank.submit_answer(
                ctx.db,
                _Once(),
                bank.SubmitRequest(
                    owner_key=f"lesson:{user.id}",
                    item_id=item.id,
                    option_id=answer,
                    max_attempts=1,
                ),
            )
        except (bank.BankItemNotFoundError, bank.BankOptionError):  # pragma: no cover — гонка
            raise answers_required() from None
        correct += int(graded.is_correct)
        answered.append(Answered(item.id, skills, graded.is_correct))
        explanations.append(
            LearningExplanationOut(
                questionId=item.id,
                correctOptionId=graded.correct or "",
                explanation=graded.why or graded.solution or "",
            )
        )
    activity = found.activity
    # Ответы по вопросам — для оценки навыков: первая попытка отдельно от повтора занятия.
    _ = await record_answers(
        ctx.db,
        user.id,
        source="course",
        activity_id=activity.id,
        answers=answered,
        now=ctx.runtime.now(),
    )
    await record_completion(
        ctx.db,
        user.id,
        kind="lesson",
        item_id=activity.id,
        subject_id=subject,
        title=activity.title,
        minutes=activity.minutes,
        correct=correct,
        total=len(found.items),
        now=ctx.runtime.now(),
    )
    return LearningCompletionOut(
        correct=correct, total=len(found.items), completed=True, explanations=explanations
    )


def _is_option(answer: AnswerValue, options: set[str]) -> bool:
    return isinstance(answer, str) and answer in options


@dataclass(frozen=True)
class _Typed:
    is_correct: bool
    explanation: LearningExplanationOut


async def _lesson_input(ctx: Ctx, item_id: str, answer: AnswerValue) -> _Typed:
    """Вписанный ответ на вопрос занятия (задание банка answer_kind=input).

    Неверно — объяснение типичной ошибки, если вписанное совпало с неверным вариантом генератора,
    иначе общий разбор. Неразборчивый ввод — 422 math_input_invalid, ничего не записывается.
    """
    try:
        result = await bank.grade_input(ctx.db, item_id, typed(answer))
    except MathInputError as exc:
        raise AppError("math_input_invalid", exc.message, 422) from None
    except bank.BankItemNotFoundError:  # pragma: no cover — гонка с импортом банка
        raise answers_required() from None
    return _Typed(
        is_correct=result.is_correct,
        explanation=LearningExplanationOut(
            questionId=item_id,
            correctOptionId="",
            explanation=result.why or result.solution,
        ),
    )


async def _complete_homework(
    ctx: Ctx, user: AccountUser, body: LearningCompleteIn
) -> LearningCompletionOut:
    """Задание «Моего плана»: статус плана растёт так же, как при ответе в «Моём плане», и
    пишется одно завершение занятия на `kind + itemId`."""
    content = load_content()
    task = content.task(body.itemId)
    if task is None or not task.questions or not _choice_only(task):
        raise activity_not_found()
    if set(body.answers) != {question.id for question in task.questions} or any(
        not _is_option(body.answers[question.id], {option.id for option in question.options})
        for question in task.questions
    ):
        raise answers_required()
    graded = await plan_service.answer_task(ctx.db, user.id, task, body.answers, ctx.runtime.now())
    return LearningCompletionOut(
        correct=sum(1 for item in graded.feedback if item.correct),
        total=len(task.questions),
        completed=True,
        explanations=[
            LearningExplanationOut(
                questionId=question.id,
                correctOptionId=content.keys[question.id].answer or "",
                explanation=next(
                    item.explanation for item in graded.feedback if item.questionId == question.id
                ),
            )
            for question in task.questions
        ],
    )


async def _complete_practice(
    ctx: Ctx, user: AccountUser, body: LearningCompleteIn
) -> LearningCompletionOut:
    """Набор практики: ответы на открытую попытку и её завершение (модуль practice).

    Запись — попытка практики: своя таблица здесь не пишется, минуты и история берутся из
    попыток. Коды практики переводятся в коды этого API.
    """
    practice_set = practice_get_set(body.itemId)
    if practice_set is None or _ort_subject(practice_set.subject_id) is None:
        raise activity_not_found()  # в сводке только наборы основного ОРТ
    try:
        letters = {key: value for key, value in body.answers.items() if isinstance(value, str)}
        if len(letters) != len(body.answers):
            raise answers_required()  # практика — только варианты
        done = await practice_service.complete_set(
            ctx.db, user.id, body.itemId, letters, ctx.runtime.now()
        )
    except AppError as exc:
        if exc.code == "practice_set_not_found":
            raise activity_not_found() from exc
        if exc.code == "practice_invalid_answer":
            raise answers_required() from exc
        raise
    result = done.result
    if result.total == 0:  # pragma: no cover — в попытке практики всегда есть вопросы
        raise activity_not_found()
    return LearningCompletionOut(
        correct=result.correct,
        total=result.total,
        completed=True,
        explanations=[
            LearningExplanationOut(
                questionId=item.question_id,
                correctOptionId=item.correct_option_id,
                explanation=item.explanation,
            )
            for item in result.explanations
        ],
    )


# ----- прогресс и история --------------------------------------------------------------------


def _percent(correct: int, total: int) -> int | None:
    return None if total == 0 else correct * 100 // total


async def progress(ctx: Ctx, user: AccountUser) -> LearningProgressOut:
    today = local_today(ctx.runtime.now())
    goals = await goals_service.get_goals(ctx.db, user.id)
    daily = goals.daily_minutes or DEFAULT_DAILY_MINUTES
    facts = await _facts(ctx.db, user.id)
    counts: dict[date, int] = defaultdict(int)
    for item in facts.done():
        counts[_day(item.at)] += 1
    scored = facts.scored()
    lessons_done = {item.item_id for item in facts.completions if item.kind == "lesson"}
    correct = sum(item.correct for item in scored)
    total = sum(item.total for item in scored)
    subjects: list[LearningSubjectProgressOut] = []
    for subject, name in SUBJECTS:
        mine = [item for item in scored if item.subject_id == subject]
        s_correct = sum(item.correct for item in mine)
        s_total = sum(item.total for item in mine)
        lessons = courses_service.lesson_ids(subject)
        subjects.append(
            LearningSubjectProgressOut(
                id=subject,
                name=name,
                lessonsCompleted=len(lessons & lessons_done),
                lessonsTotal=len(lessons),
                activitiesCompleted=len(mine),
                correct=s_correct,
                total=s_total,
                percent=_percent(s_correct, s_total),
            )
        )
    return LearningProgressOut(
        today=today.isoformat(),
        dailyMinutes=daily,
        goalsSet=goals.daily_minutes is not None or goals.main_target_score is not None,
        todayMinutes=facts.time.day_minutes(today),
        streak=streak(facts.time.active_days, today),
        activity=[
            LearningProgressDayOut(
                date=day.isoformat(),
                minutes=facts.time.day_minutes(day),
                activities=counts.get(day, 0),
                goalReached=facts.time.day_minutes(day) >= daily,
            )
            for day in _window(today)
        ],
        accuracy=LearningAccuracyOut(
            correct=correct, total=total, percent=_percent(correct, total)
        ),
        subjects=subjects,
        lastTest=_last_test(facts.exams),
    )


async def history(  # noqa: PLR0913 - фильтры запроса
    db: AsyncSession,
    user_id: uuid.UUID,
    *,
    kind: HistoryKind | None,
    subject: SubjectId | None,
    include: Collection[HistoryInclude] = (),
    limit: int,
    offset: int,
) -> LearningHistoryOut:
    """История с фильтрами. Каждая попытка практики — своя запись. Объём мал (наборы и задания
    ограничены содержимым, попытки практики — последними 200), поэтому сборка в памяти.

    По умолчанию — прежний формат (фронтенд проверяет его строгой схемой): занятия с вопросами,
    `kind` из homework/lesson/practice, `total` > 0. `include=exam` добавляет пробники
    (`kind: exam`, `subjectId: null`), `include=theory` — теорию «Моего плана» (`total` = 0).
    Фильтр `kind=exam` включает пробники и без `include`.
    """
    facts = await _facts(db, user_id)
    exams = "exam" in include or kind == "exam"
    theory = "theory" in include

    def wanted(item: Done) -> bool:
        if item.kind == "exam":
            return exams and subject is None
        if item.total == 0 and not theory:
            return False
        return (kind is None or item.kind == kind) and (
            subject is None or item.subject_id == subject
        )

    items = [
        entry
        for item in facts.done()
        if wanted(item)
        if (entry := _history_entry(item)) is not None
    ]
    return LearningHistoryOut(
        items=items[offset : offset + limit],
        total=len(items),
        nextOffset=offset + limit if offset + limit < len(items) else None,
    )


def check_content() -> None:
    """У каждого задания плана должен быть предмет ОРТ: иначе ошибка при импорте, а не у ученика."""
    for task in load_content().tasks:
        _ = plan_subject(task.subject)


check_content()
