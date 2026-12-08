"""Работа с занятиями под блокировкой владельца."""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from pydantic import ValidationError
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.clock import local_today
from mental.core.errors import AppError
from mental.core.settings import Settings
from mental.db.tx import bounded_locks
from mental.mathcheck import MathAnswerIn, MathInputError
from mental.modules.accounts.api import OwnerRef
from mental.modules.accounts.deps import Ctx, require_unattached_guest
from mental.modules.bank import service as bank
from mental.modules.bank.learning import LearningItem, learning_items
from mental.modules.curriculum import service as curriculum
from mental.modules.curriculum import views
from mental.modules.curriculum.schemas import UnitDetailsOut
from mental.modules.mastery import assessment, forecast, reviews
from mental.modules.mastery import service as mastery
from mental.modules.mastery.models import AnswerEvent
from mental.modules.mastery.rules import StudyOutcome
from mental.modules.sessions import diagnostic, picking, sections, unit_steps
from mental.modules.sessions.events import StepFinished, completed_steps
from mental.modules.sessions.models import SessionKind, StudyAnswer, StudySession
from mental.modules.sessions.picking import Pick, Picker
from mental.modules.sessions.schemas import (
    DiagnosticResultOut,
    GradeOut,
    LearnPassageOut,
    LearnSessionOut,
    ScheduledItem,
    SessionResultOut,
    StudyAnswerIn,
    StudyAnswerOut,
    TheoryOut,
    WorkedExample,
)
from mental.modules.sessions.unit_steps import UnitResult, UnitWork

UNIT_STEPS: tuple[SessionKind, ...] = (
    "entry",
    "practice",
    "mini_test",
    "fixing",
    "prerequisites",
    "rework_practice",
    "rework_test",
)
UNIT_KINDS: dict[str, SessionKind] = {kind: kind for kind in UNIT_STEPS}
IMMEDIATE_FEEDBACK = frozenset(
    {"practice", "free_practice", "fixing", "rework_practice", "mistakes", "warmup"}
)
SIMILAR_FEEDBACK = frozenset({"practice", "free_practice", "rework_practice"})
PROGRESS_PRACTICE_SCOPE = "progress-practice:"


@dataclass(frozen=True)
class Study:
    ctx: Ctx
    owner: OwnerRef
    settings: Settings

    @property
    def db(self) -> AsyncSession:
        return self.ctx.db

    def now(self) -> datetime:
        return self.ctx.runtime.now()

    async def lock(self) -> None:
        if self.owner.kind == "guest":
            async with bounded_locks(self.db):
                await require_unattached_guest(self.db, self.owner.id, lock=True)
        await mastery.lock_owner(self.db, self.owner)

    async def reserved_items(self) -> set[str]:
        taken = await picking.active_item_ids(self.db, self.owner)
        if self.owner.kind == "user":
            taken.update(await mastery.worked_item_ids(self.db, self.owner.id))
        return taken


def session_not_found() -> AppError:
    return AppError("learn_session_not_found", "Занятие не найдено", 404)


def step_unavailable() -> AppError:
    return AppError("learn_step_unavailable", "Откройте юнит и выберите текущий шаг", 409)


def invalid_answer() -> AppError:
    return AppError("learn_invalid_answer", "Ответ не подходит к этому вопросу", 422)


def session_items(row: StudySession) -> list[ScheduledItem]:
    return [ScheduledItem.model_validate(item) for item in row.items]


async def owned_session(study: Study, session_id: uuid.UUID) -> StudySession:
    row = await study.db.scalar(
        select(StudySession).where(
            StudySession.id == session_id,
            StudySession.owner_kind == study.owner.kind,
            StudySession.owner_id == study.owner.id,
        )
    )
    if row is None or (study.owner.kind == "guest" and row.kind != "diagnostic"):
        raise session_not_found()
    return row


async def active(study: Study, scope: str) -> StudySession | None:
    return await study.db.scalar(
        select(StudySession).where(
            StudySession.owner_kind == study.owner.kind,
            StudySession.owner_id == study.owner.id,
            StudySession.scope == scope,
            StudySession.finished_at.is_(None),
        )
    )


async def snapshot(study: Study, row: StudySession) -> LearnSessionOut:
    items = session_items(row)
    ids = await study.db.scalars(
        select(StudyAnswer.item_id)
        .where(StudyAnswer.session_id == row.id)
        .order_by(StudyAnswer.sequence)
    )
    return LearnSessionOut(
        id=row.id,
        kind=row.kind,
        unit_slug=row.unit_slug,
        section_slug=row.section_slug,
        sequence=row.sequence,
        answered_item_ids=list(ids),
        questions=[item.question for item in items],
        total=sum(row.diagnostic_counts.values())
        if row.diagnostic_counts
        else sum(not item.remedial for item in items),
        passages=[LearnPassageOut.model_validate(item) for item in row.passages],
        server_now=study.now(),
        deadline_at=row.deadline_at,
        finished_at=row.finished_at,
    )


@dataclass(frozen=True)
class SessionSpec:
    id: uuid.UUID
    kind: SessionKind
    scope: str
    unit_slug: str | None = None
    section_slug: str | None = None
    deadline_at: datetime | None = None
    diagnostic_counts: dict[str, int] | None = None


async def create(study: Study, spec: SessionSpec, items: Sequence[ScheduledItem]) -> StudySession:
    passages = await picking.passages(study.db, items)
    row = StudySession(
        id=spec.id,
        kind=spec.kind,
        scope=spec.scope,
        owner_kind=study.owner.kind,
        owner_id=study.owner.id,
        unit_slug=spec.unit_slug,
        section_slug=spec.section_slug,
        items=[item.model_dump(mode="json") for item in items],
        passages=[passage.model_dump(mode="json") for passage in passages],
        sequence=0,
        started_at=study.now(),
        deadline_at=spec.deadline_at,
        diagnostic_counts=spec.diagnostic_counts,
    )
    study.db.add(row)
    await study.db.flush()
    return row


async def _unit_work(study: Study, slug: str) -> UnitWork:
    catalog = await curriculum.load_catalog(study.db)
    unit = catalog.unit(slug)
    return UnitWork(catalog, unit, await mastery.unit_rows(study.db, study.owner.id))


async def unit_picker(study: Study, work: UnitWork, seed: uuid.UUID) -> Picker:
    seen = await mastery.seen_items(study.db, study.owner, [work.unit.slug])
    seen.update(await picking.seen_in_sessions(study.db, study.owner, work.unit.slug))
    return await session_picker(study, seed, seen)


async def session_picker(study: Study, seed: uuid.UUID, seen: set[str]) -> Picker:
    return Picker(
        study.settings,
        seed,
        seen,
        await mastery.abilities(study.db, study.owner),
        taken=await study.reserved_items(),
    )


async def start_unit(study: Study, slug: str) -> LearnSessionOut:
    await mastery.lock_owner(study.db, study.owner)
    work = await _unit_work(study, slug)
    progress = mastery.learner_path(work.rows, work.catalog, study.now())
    status = work.catalog.status(work.unit, progress)
    kind = UNIT_KINDS.get(status.step or "")
    if kind is None or status.state == "locked":
        raise step_unavailable()
    scope = f"unit:{slug}"
    if row := await active(study, scope):
        if row.kind == kind:
            return await snapshot(study, row)
        # Состояние мог обновить тест секции. Состав и ответы прошлого шага остаются в истории.
        row.finished_at = study.now()
        row.result = SessionResultOut(
            id=row.id,
            kind=row.kind,
            correct=0,
            total=len(row.items),
            passed=False,
            unit_state=status.state,
        ).model_dump(mode="json")
        await study.db.flush()
    sid = uuid.uuid4()
    picker = await unit_picker(study, work, sid)
    choices = await unit_steps.unit_picks(study.db, study.owner, work, kind, picker)
    items = await picking.materialize(study.db, choices)
    unit = mastery.ensure_progress(study.db, work.rows, study.owner.id, slug, status)
    mastery.change(unit, study.now(), StudyOutcome("start"))
    row = await create(study, SessionSpec(sid, kind, scope, slug, work.unit.section_slug), items)
    return await snapshot(study, row)


async def start_diagnostic(study: Study) -> LearnSessionOut:
    await study.lock()
    if row := await active(study, diagnostic.SCOPE):
        return await snapshot(study, row)
    diagnostic.check_cooldown(study, await diagnostic.latest(study))
    catalog = await curriculum.load_catalog(study.db)
    counts = diagnostic.quota(study, catalog)
    if not counts:
        raise picking.unavailable()
    await diagnostic.seed_assessment(study, catalog)
    sid = uuid.uuid4()
    choices = await diagnostic.choices(study, catalog, counts, session_id=sid, issued=[])
    items = await picking.materialize(study.db, choices)
    row = await create(
        study,
        SessionSpec(
            sid,
            "diagnostic",
            diagnostic.SCOPE,
            deadline_at=study.now() + timedelta(minutes=study.settings.learn_diagnostic_minutes),
            diagnostic_counts=counts,
        ),
        items,
    )
    return await snapshot(study, row)


async def diagnostic_result(study: Study) -> DiagnosticResultOut:
    row = await diagnostic.latest(study)
    if row is not None and row.result is not None:
        result = SessionResultOut.model_validate(row.result)
        if result.diagnostic is not None:
            return result.diagnostic
    raise AppError("learn_diagnostic_not_found", "Сначала пройдите диагностику", 404)


async def _theory(study: Study, work: UnitWork) -> TheoryOut:
    blocks = views.blocks(work.unit)
    if blocks:
        return TheoryOut(unit_slug=work.unit.slug, blocks=blocks, examples=[], passages=[])
    refs = await _example_refs(study, work)
    items = await picking.materialize(study.db, picking.unit_choices(refs, work.catalog, work.unit))
    examples: list[WorkedExample] = []
    for item in items:
        solution = await bank.worked_solution(study.db, item.question.id)
        examples.append(
            WorkedExample(
                question=item.question,
                correct_answer=solution.correct_answer,
                solution=solution.solution,
            )
        )
    return TheoryOut(
        unit_slug=work.unit.slug,
        blocks=[],
        examples=examples,
        passages=await picking.passages(study.db, items),
    )


async def _example_refs(study: Study, work: UnitWork) -> list[LearningItem]:
    row = work.rows[work.unit.slug]
    cached = row.active_examples or []
    if cached:
        refs = {ref.id: ref for ref in await learning_items(study.db, item_ids=cached)}
        if len(refs) == len(cached):
            return [refs[item] for item in cached]
    picker = await unit_picker(study, work, unit_steps.theory_seed(study.owner, work.unit.slug))
    pool = await learning_items(study.db, curriculum.links(work.unit))
    refs = picker.pick(pool, Pick(work.subject, study.settings.learn_theory_examples))
    example_ids = [ref.id for ref in refs]
    row.active_examples = example_ids
    row.worked_items = [*row.worked_items, *example_ids]
    await study.db.flush()
    return refs


async def get_theory(study: Study, slug: str) -> TheoryOut:
    await study.lock()
    work = await _unit_work(study, slug)
    progress = mastery.learner_path(work.rows, work.catalog, study.now())
    if work.catalog.status(work.unit, progress).step not in {"theory", "rework_theory"}:
        raise step_unavailable()
    return await _theory(study, work)


async def complete_theory(study: Study, slug: str) -> UnitDetailsOut:
    await mastery.lock_owner(study.db, study.owner)
    work = await _unit_work(study, slug)
    now = study.now()
    progress = mastery.learner_path(work.rows, work.catalog, now)
    status = work.catalog.status(work.unit, progress)
    if status.step in {"practice", "rework_practice"}:
        return views.details(work.catalog, slug, progress)
    if status.step not in {"theory", "rework_theory"}:
        raise step_unavailable()
    row = work.rows[slug]
    if status.state in {"paused", "needs_help"}:
        mastery.change(row, now, StudyOutcome("resume"))
    mastery.change(row, now, StudyOutcome("theory_read"))
    await study.db.flush()
    await completed_steps.run(
        study.db,
        StepFinished(
            study.owner.id, status.step, f"theory:{uuid.uuid4()}", now, slug, work.unit.section_slug
        ),
        study.settings,
        None,
    )
    return views.details(work.catalog, slug, mastery.learner_path(work.rows, work.catalog, now))


async def _grade(study: Study, item: ScheduledItem, body: StudyAnswerIn) -> GradeOut:
    try:
        grade = await bank.grade_learning(
            study.db, item.question.id, item.question.answer_kind, body.answer
        )
    except MathInputError as exc:
        raise AppError("math_input_invalid", exc.message, 422) from None
    except (bank.BankError, ValidationError):
        raise invalid_answer() from None
    return GradeOut(
        item_id=item.question.id,
        is_correct=grade.is_correct,
        correct_answer=grade.correct_answer,
        explanation=grade.why,
        solution=grade.solution,
        mistake=grade.mistake,
    )


async def _add_similar(
    study: Study, row: StudySession, item: ScheduledItem
) -> ScheduledItem | None:
    link = unit_steps.bank_link(item)
    if link is None:
        return None
    refs = await learning_items(study.db, [link])
    items = session_items(row)
    seen = await mastery.seen_items(
        study.db, study.owner, [item.unit_slug] if item.unit_slug else None
    )
    if item.unit_slug is not None:
        seen.update(await picking.seen_in_sessions(study.db, study.owner, item.unit_slug))
    picker = await session_picker(study, row.id, seen)
    for previous in items:
        picker.taken.add(previous.question.id)
        if previous.question.passage_id is not None:
            picker.passages[previous.question.passage_id] += 1
    pool = [ref for ref in refs if ref.id not in seen and picker.accepts(ref)]
    if not pool:
        return None
    ref = picker.pick(pool, Pick(item.subject_slug, 1, avoid_passage=item.question.passage_id))[0]
    choice = picking.Choice(
        ref, item.subject_slug, item.section_slug, item.unit_slug, hints=True, remedial=True
    )
    picked = (await picking.materialize(study.db, [choice]))[0]
    passages = await picking.passages(study.db, [picked])
    if ref.passage_id not in {LearnPassageOut.model_validate(p).id for p in row.passages}:
        row.passages = [*row.passages, *(p.model_dump(mode="json") for p in passages)]
    row.items = [x.model_dump(mode="json") for x in picking.group_passages([*items, picked])]
    return picked


def _answer_enc(study: Study, answer: str | MathAnswerIn | None) -> str | None:
    if answer is None:
        return None
    raw = answer if isinstance(answer, str) else answer.model_dump_json()
    return study.ctx.runtime.crypto.seal(raw, context=mastery.ANSWER_CONTEXT)


def _before_answer(row: StudySession, body: StudyAnswerIn, now: datetime) -> ScheduledItem:
    if row.finished_at is not None:
        raise AppError("learn_session_finished", "Занятие уже завершено", 409)
    if row.deadline_at is not None and now >= row.deadline_at:
        raise AppError("learn_session_expired", "Время вышло. Завершите занятие", 409)
    if body.sequence != row.sequence + 1:
        raise AppError("learn_sequence_conflict", "Обновите занятие и отправьте ответ снова", 409)
    item = next((i for i in session_items(row) if i.question.id == body.item_id), None)
    if (
        item is None
        or (body.answer is None and row.kind != "diagnostic")
        or (body.hint_used and item.question.hint is None)
    ):
        raise invalid_answer()
    return item


async def answer(study: Study, session_id: uuid.UUID, body: StudyAnswerIn) -> StudyAnswerOut:
    await study.lock()
    row = await owned_session(study, session_id)
    previous = await study.db.get(StudyAnswer, (row.id, body.sequence))
    if previous is not None:
        return StudyAnswerOut.model_validate(previous.receipt)

    now = study.now()
    item = _before_answer(row, body, now)
    if (
        await study.db.scalar(
            select(StudyAnswer.sequence).where(
                StudyAnswer.session_id == row.id, StudyAnswer.item_id == body.item_id
            )
        )
        is not None
    ):
        raise AppError("learn_sequence_conflict", "На этот вопрос уже ответили", 409)
    grade = await _grade(study, item, body)
    previous = await study.db.get(StudyAnswer, (row.id, row.sequence)) if row.sequence else None
    elapsed = now - (previous.answered_at if previous else row.started_at)
    elapsed_seconds = min(study.settings.learn_max_answer_seconds, max(0, elapsed.total_seconds()))
    event = AnswerEvent(
        event_key=f"session:{row.id}:{body.sequence}",
        owner_kind=study.owner.kind,
        owner_id=study.owner.id,
        item_id=item.question.id,
        template_id=item.template_id,
        skill=item.skill,
        topic=item.question.topic,
        bank_section=item.question.section,
        unit_slug=item.unit_slug,
        section_slug=item.section_slug,
        subject_slug=item.subject_slug,
        difficulty=item.question.difficulty,
        kind=row.kind,
        answer_enc=_answer_enc(study, body.answer),
        correct=grade.is_correct,
        mistake=grade.mistake,
        hint_used=body.hint_used,
        elapsed_ms=int(elapsed_seconds * 1_000),
        answered_at=now,
    )
    _ = await mastery.record_answer(study.db, event, study.settings)
    similar = None
    if (
        not grade.is_correct
        and not item.remedial
        and row.kind in SIMILAR_FEEDBACK
        and not row.scope.startswith(PROGRESS_PRACTICE_SCOPE)
    ):
        similar = await _add_similar(study, row, item)
    upcoming, passages = await _extend_diagnostic(study, row, body.sequence)
    feedback = grade if row.kind in IMMEDIATE_FEEDBACK else None
    receipt = StudyAnswerOut(
        item_id=body.item_id,
        sequence=body.sequence,
        is_correct=grade.is_correct if feedback else None,
        feedback=feedback,
        similar=similar.question if similar else None,
        next_questions=[item.question for item in upcoming],
        passages=passages
        + (
            [
                LearnPassageOut.model_validate(p)
                for p in row.passages
                if LearnPassageOut.model_validate(p).id == similar.question.passage_id
            ]
            if similar and similar.question.passage_id != item.question.passage_id
            else []
        ),
    )
    study.db.add(
        StudyAnswer(
            session_id=row.id,
            sequence=body.sequence,
            item_id=body.item_id,
            correct=grade.is_correct,
            answered_at=now,
            grade=grade.model_dump(mode="json"),
            receipt=receipt.model_dump(mode="json"),
        )
    )
    row.sequence = body.sequence
    await study.db.flush()
    return receipt


async def _extend_diagnostic(
    study: Study,
    row: StudySession,
    sequence: int,
) -> tuple[list[ScheduledItem], list[LearnPassageOut]]:
    if not row.diagnostic_counts or sequence != len(row.items):
        return [], []
    choices = await diagnostic.choices(
        study,
        await curriculum.load_catalog(study.db),
        row.diagnostic_counts,
        session_id=row.id,
        issued=session_items(row),
    )
    if not choices:
        return [], []
    items = await picking.materialize(study.db, choices)
    passages = await picking.passages(study.db, items)
    row.items = [*row.items, *(item.model_dump(mode="json") for item in items)]
    row.passages = [*row.passages, *(passage.model_dump(mode="json") for passage in passages)]
    return items, passages


async def _finish_result(
    study: Study,
    outcome: UnitResult,
) -> SessionResultOut:
    row, now, correct = outcome.row, outcome.now, outcome.correct_items
    if row.kind == "diagnostic":
        catalog = await curriculum.load_catalog(study.db)
        result = await diagnostic.finish(study, catalog, outcome)
        return SessionResultOut(
            id=row.id,
            kind=row.kind,
            correct=len(correct),
            total=sum((row.diagnostic_counts or {}).values()),
            passed=True,
            unit_state=None,
            diagnostic=result,
        )
    if row.kind == "section_test":
        catalog = await curriculum.load_catalog(study.db)
        result = await sections.apply_section(study.db, catalog, outcome)
        await store_section_forecast(study, catalog, row.id, now)
        return result
    if row.kind == "review":
        return await sections.apply_review(study.db, outcome)
    if row.kind == "warmup":
        await sections.apply_warmup(study.db, outcome)
    if row.unit_slug is not None:
        catalog = await curriculum.load_catalog(study.db)
        work = UnitWork(
            catalog, catalog.units[row.unit_slug], await mastery.unit_rows(study.db, study.owner.id)
        )
        if row.kind == "base_check":
            return await unit_steps.apply_base_check(study.db, work, outcome)
        if row.kind == "entry":
            saved = await assessment.assessments(study.db, study.owner)
            section = saved.get(work.unit.section_slug)
            outcome = replace(
                outcome, fast_track=section is not None and section.assessment == "strong"
            )
        result = unit_steps.apply_unit_result(study.db, work, outcome)
        if result.unit_closed:
            await reviews.schedule(
                study.db, work.rows[row.unit_slug], local_today(now), study.settings
            )
        if row.kind == "rework_test" and result.unit_closed:
            await study.db.flush()
            if await sections.finish_rework(study.db, catalog, outcome):
                result.section_closed, result.section_state = True, "passed"
        return result
    return SessionResultOut(
        id=row.id,
        kind=row.kind,
        correct=len(correct),
        total=len(outcome.items),
        passed=True,
        unit_state=None,
    )


async def finish(study: Study, session_id: uuid.UUID) -> SessionResultOut:
    await study.lock()
    row = await owned_session(study, session_id)
    if row.result is not None:
        return SessionResultOut.model_validate(row.result)
    now = study.now()
    items = [item for item in session_items(row) if not item.remedial]
    answers = list(
        await study.db.scalars(
            select(StudyAnswer)
            .where(StudyAnswer.session_id == row.id)
            .order_by(StudyAnswer.sequence)
        )
    )
    baseline = {item.question.id for item in items}
    answered = {a.item_id for a in answers}
    pending = baseline - answered or (
        row.diagnostic_counts and len(answered) < sum(row.diagnostic_counts.values())
    )
    if pending and (row.deadline_at is None or now < row.deadline_at):
        raise AppError("learn_session_incomplete", "Сначала ответьте на все вопросы", 409)
    correct = {a.item_id for a in answers if a.correct and a.item_id in baseline}
    first_pass = await _first_mini_attempt(study, row)
    result = await _finish_result(
        study, UnitResult(row, items, correct, study.settings, now, answered)
    )
    result.reviews = [GradeOut.model_validate(a.grade) for a in answers]
    row.finished_at = now
    await study.db.flush()
    if study.owner.kind == "user":
        await completed_steps.run(
            study.db,
            StepFinished(
                study.owner.id,
                row.kind,
                f"session:{row.id}",
                now,
                row.unit_slug,
                row.section_slug,
                result.passed,
                first_pass and result.passed,
            ),
            study.settings,
            result,
        )
    row.result = result.model_dump(mode="json")
    await study.db.flush()
    return result


async def _first_mini_attempt(study: Study, row: StudySession) -> bool:
    if row.kind != "mini_test" or row.unit_slug is None:
        return False
    previous = await study.db.scalar(
        select(StudySession.id)
        .where(
            StudySession.owner_kind == row.owner_kind,
            StudySession.owner_id == row.owner_id,
            StudySession.unit_slug == row.unit_slug,
            StudySession.kind == "mini_test",
            StudySession.finished_at.is_not(None),
            StudySession.id != row.id,
        )
        .limit(1)
    )
    return previous is None


async def store_section_forecast(
    study: Study,
    catalog: curriculum.Catalog,
    reference: uuid.UUID,
    now: datetime,
) -> None:
    result = await forecast.calculate(study.db, study.owner, catalog, study.settings)
    point = forecast.HistoryEntry(
        lower=result.estimate.lower,
        upper=result.estimate.upper,
        source="section_test",
        at=now,
    )
    await forecast.store(study.db, study.owner, result.estimate, point, reference)


async def anonymize(db: AsyncSession, user_id: uuid.UUID) -> None:
    await mastery.lock_owner(db, OwnerRef("user", user_id))
    _ = await db.execute(
        delete(StudySession).where(
            StudySession.owner_kind == "user", StudySession.owner_id == user_id
        )
    )
