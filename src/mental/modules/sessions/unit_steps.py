"""Подготовка шагов юнита. Все задания берутся из проверенного банка."""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.settings import Settings
from mental.modules.accounts.api import OwnerRef
from mental.modules.bank.learning import BankLink, learning_items
from mental.modules.curriculum import service as curriculum
from mental.modules.curriculum.models import Unit
from mental.modules.curriculum.schemas import CLOSED_STATES, UnitState
from mental.modules.mastery import service as mastery
from mental.modules.mastery.models import UnitProgress
from mental.modules.mastery.rules import StudyOutcome, UnitAction
from mental.modules.sessions import picking
from mental.modules.sessions.models import SessionKind, StudyAnswer, StudySession
from mental.modules.sessions.picking import Choice, Pick, Picker, unit_choices
from mental.modules.sessions.schemas import ScheduledItem, SessionResultOut


@dataclass(frozen=True)
class UnitWork:
    catalog: curriculum.Catalog
    unit: Unit
    rows: dict[str, UnitProgress]
    practice_size: int | None = None

    @property
    def subject(self) -> str:
        return self.catalog.subject_of(self.unit).slug

    def previous_closed(self) -> Unit | None:
        earlier: list[Unit] = []
        for unit in self.catalog.subject_units(self.subject):
            if unit.slug == self.unit.slug:
                break
            if (row := self.rows.get(unit.slug)) is not None and row.state in CLOSED_STATES:
                earlier.append(unit)
        return earlier[-1] if earlier else None


def bank_link(item: ScheduledItem) -> BankLink | None:
    if item.skill:
        return BankLink(section=item.question.section, skill=item.skill)
    if item.template_id:
        return BankLink(section=item.question.section, template_id=item.template_id)
    return None


async def _fix_picks(
    db: AsyncSession,
    owner: OwnerRef,
    work: UnitWork,
    picker: Picker,
) -> list[Choice]:
    previous = await db.scalar(
        select(StudySession)
        .where(
            StudySession.owner_kind == owner.kind,
            StudySession.owner_id == owner.id,
            StudySession.unit_slug == work.unit.slug,
            StudySession.kind == "mini_test",
            StudySession.finished_at.is_not(None),
        )
        .order_by(StudySession.finished_at.desc(), StudySession.id.desc())
        .limit(1)
    )
    if previous is None:
        raise picking.unavailable()
    wrong = set(
        await db.scalars(
            select(StudyAnswer.item_id).where(
                StudyAnswer.session_id == previous.id, ~StudyAnswer.correct
            )
        )
    )
    items = [ScheduledItem.model_validate(item) for item in previous.items]
    errors = [item for item in items if item.question.id in wrong]
    references = {link for item in errors if (link := bank_link(item)) is not None}
    pool = await learning_items(db, references)
    choices: list[Choice] = []
    for item in errors:
        link = bank_link(item)
        matching = [
            ref
            for ref in pool
            if link is not None and ref.matches(link) and ref.id != item.question.id
        ]
        refs = picker.pick(matching, Pick(work.subject, 2, avoid_passage=item.question.passage_id))
        unit = work.catalog.units.get(item.unit_slug or "", work.unit)
        choices.extend(unit_choices(refs[:1], work.catalog, unit, hints=True))
        choices.extend(unit_choices(refs[1:], work.catalog, unit))
    return choices


async def unit_picks(
    db: AsyncSession,
    owner: OwnerRef,
    work: UnitWork,
    kind: SessionKind,
    picker: Picker,
) -> list[Choice]:
    settings = picker.settings
    if kind == "fixing":
        return await _fix_picks(db, owner, work, picker)
    if kind in {"prerequisites", "base_check"}:
        bases = work.catalog.bases(work.unit)
        pool = await learning_items(db, {link for base in bases for link in curriculum.links(base)})
        return [
            choice
            for base in bases
            for choice in unit_choices(
                picker.pick(
                    picking.for_unit(pool, base), Pick(work.subject, settings.learn_base_questions)
                ),
                work.catalog,
                base,
            )
        ]
    earlier = work.previous_closed() if kind == "mini_test" else None
    links = curriculum.links(work.unit)
    pool = await learning_items(db, [*links, *(curriculum.links(earlier) if earlier else [])])
    count = {
        "entry": settings.learn_entry_questions,
        "practice": settings.learn_practice_questions,
        "mini_test": settings.learn_mini_questions,
        "rework_practice": settings.learn_rework_questions,
        "rework_test": settings.learn_rework_questions,
        "review": settings.learn_review_questions,
        "free_practice": work.practice_size or settings.learn_practice_questions,
    }.get(kind)
    if count is None:
        raise ValueError(f"Неизвестный шаг юнита: {kind}")

    prior = []
    if earlier is not None:
        prior = unit_choices(
            picker.pick(picking.for_unit(pool, earlier), Pick(work.subject, 1)),
            work.catalog,
            earlier,
        )
    refs = picker.pick(
        picking.for_unit(pool, work.unit, links),
        Pick(work.subject, count - len(prior), require_hard=kind == "mini_test"),
    )
    hints = kind in {"practice", "rework_practice", "free_practice"}
    return [
        *unit_choices(
            sorted(refs, key=lambda ref: ref.difficulty), work.catalog, work.unit, hints=hints
        ),
        *prior,
    ]


def _passed(kind: SessionKind, correct: int, own: int, total: int, settings: Settings) -> bool:
    if kind == "entry":
        return correct == total
    if kind == "mini_test":
        return correct >= settings.learn_mini_pass and own >= settings.learn_mini_own_pass
    if kind == "rework_test":
        return correct >= settings.learn_rework_pass
    return True


@dataclass(frozen=True)
class UnitResult:
    row: StudySession
    items: Sequence[ScheduledItem]
    correct_items: set[str]
    settings: Settings
    now: datetime
    answered_items: set[str] = field(default_factory=set[str])
    fast_track: bool = False


def apply_unit_result(
    db: AsyncSession,
    work: UnitWork,
    result: UnitResult,
) -> SessionResultOut:
    session, correct = result.row, result.correct_items
    unit, rows, now = work.unit, work.rows, result.now
    unit_progress = rows.get(unit.slug)
    state: UnitState | None = unit_progress.state if unit_progress else None
    total = sum(not item.remedial for item in result.items)
    own = sum(item.question.id in correct and item.unit_slug == unit.slug for item in result.items)
    passed = _passed(session.kind, len(correct), own, total, result.settings)
    if unit_progress is None or unit_progress.step != session.kind:
        return SessionResultOut(
            id=session.id,
            kind=session.kind,
            correct=len(correct),
            total=total,
            passed=passed,
            unit_state=state,
        )
    before = mastery.learner_path(rows, work.catalog, now)
    blockers = (
        tuple(
            dict.fromkeys(
                item.unit_slug
                for item in result.items
                if item.unit_slug is not None
                and item.question.id not in correct
                and work.catalog.is_visible(work.catalog.units[item.unit_slug])
            )
        )
        if session.kind == "prerequisites"
        else ()
    )
    settings = result.settings
    actions: dict[SessionKind, UnitAction] = {
        "entry": "entry_result",
        "practice": "practice_done",
        "mini_test": "mini_result",
        "fixing": "fixing_done",
        "prerequisites": "bases_result",
        "rework_practice": "practice_done",
        "rework_test": "rework_result",
    }
    action = actions.get(session.kind)
    if action is not None:
        mastery.change(
            unit_progress,
            now,
            StudyOutcome(
                action,
                passed=passed,
                blockers=blockers,
                failure_limit=settings.learn_mini_failure_limit,
                help_delay_days=settings.learn_help_delay_days,
                can_check_bases=bool(work.catalog.bases(unit)),
                fast_track=result.fast_track,
            ),
        )
        for slug in blockers:
            base = work.catalog.units[slug]
            row = mastery.ensure_progress(
                db, rows, session.owner_id, slug, work.catalog.status(base, before)
            )
            mastery.change(row, now, StudyOutcome("assign_base"))
    after = mastery.learner_path(rows, work.catalog, now)
    unlocked = mastery.unlocked_units(work.catalog, before, after)
    return SessionResultOut(
        id=session.id,
        kind=session.kind,
        correct=len(correct),
        total=total,
        passed=passed,
        unit_state=unit_progress.state,
        unit_closed=state not in CLOSED_STATES and unit_progress.state in CLOSED_STATES,
        unlocked_units=unlocked,
    )


async def apply_base_check(
    db: AsyncSession,
    work: UnitWork,
    result: UnitResult,
) -> SessionResultOut:
    progress = mastery.learner_path(work.rows, work.catalog, result.now)
    wrong = {
        item.unit_slug
        for item in result.items
        if item.unit_slug is not None and item.question.id not in result.correct_items
    }
    for base in work.catalog.bases(work.unit):
        if base.slug in wrong:
            row = mastery.ensure_progress(
                db, work.rows, result.row.owner_id, base.slug, work.catalog.status(base, progress)
            )
            mastery.change(row, result.now, StudyOutcome("assign_base"))
    return SessionResultOut(
        id=result.row.id,
        kind=result.row.kind,
        correct=len(result.correct_items),
        total=len(result.items),
        passed=not wrong,
        unit_state=work.catalog.status(work.unit, progress).state,
    )


def theory_seed(owner: OwnerRef, slug: str) -> uuid.UUID:
    return uuid.uuid5(owner.id, f"learn:theory:{slug}")
