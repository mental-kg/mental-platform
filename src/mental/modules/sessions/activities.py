"""Старт теста секции, повтора и свободной практики."""

import uuid
from collections import defaultdict
from datetime import timedelta

from pydantic import Field

from mental.core.clock import local_today
from mental.modules.bank.learning import learning_items
from mental.modules.curriculum import service as curriculum
from mental.modules.curriculum.schemas import CLOSED_STATES, LearnOut
from mental.modules.mastery import mistakes, reviews
from mental.modules.mastery import service as mastery
from mental.modules.mastery.models import Review
from mental.modules.sessions import picking, sections, service, unit_steps
from mental.modules.sessions.picking import Choice, Pick, Picker
from mental.modules.sessions.schemas import LearnSessionOut
from mental.modules.sessions.service import SessionSpec, Study


async def start_section(study: Study, slug: str) -> LearnSessionOut:
    await mastery.lock_owner(study.db, study.owner)
    catalog = await curriculum.load_catalog(study.db)
    section = catalog.section(slug)
    scope = f"section:{slug}"
    if active := await service.active(study, scope):
        return await service.snapshot(study, active)
    rows = await mastery.unit_rows(study.db, study.owner.id)
    previous = (await reviews.section_rows(study.db, study.owner.id)).get(slug)
    sections.check_retry(previous, rows, local_today(study.now()).isoformat())
    sid = uuid.uuid4()
    seen = await mastery.seen_items(study.db, study.owner)
    picker = await service.session_picker(study, sid, seen)
    choices = await sections.picks(study.db, catalog, section, picker)
    items = await picking.materialize(study.db, choices)
    minutes = (
        len(choices) * study.settings.learn_section_minutes_per_question
        + len(picker.passages) * study.settings.learn_reading_minutes_per_passage
    )
    spec = SessionSpec(
        sid,
        "section_test",
        scope,
        section_slug=slug,
        deadline_at=study.now() + timedelta(minutes=minutes),
    )
    return await service.snapshot(study, await service.create(study, spec, items))


async def start_unit_activity(
    study: Study, slug: str, *, review: bool, practice_size: int | None = None
) -> LearnSessionOut:
    await mastery.lock_owner(study.db, study.owner)
    catalog = await curriculum.load_catalog(study.db)
    unit = catalog.unit(slug)
    rows = await mastery.unit_rows(study.db, study.owner.id)
    status = catalog.status(unit, mastery.learner_path(rows, catalog, study.now()))
    kind = "review" if review else "free_practice"
    scope = f"{service.PROGRESS_PRACTICE_SCOPE}{slug}" if practice_size else f"{kind}:{slug}"
    if active := await service.active(study, scope):
        return await service.snapshot(study, active)
    if review:
        due = await study.db.get(Review, (study.owner.id, slug))
        if (
            due is None
            or due.due_on > local_today(study.now())
            or status.state not in CLOSED_STATES
        ):
            raise service.step_unavailable()
    elif status.state in {"locked", "paused"}:
        raise service.step_unavailable()
    sid = uuid.uuid4()
    work = unit_steps.UnitWork(catalog, unit, rows, practice_size)
    picker = await service.unit_picker(study, work, sid)
    choices = await unit_steps.unit_picks(study.db, study.owner, work, kind, picker)
    items = await picking.materialize(study.db, choices)
    spec = SessionSpec(sid, kind, scope, slug, unit.section_slug)
    return await service.snapshot(study, await service.create(study, spec, items))


async def start_base_check(study: Study, slug: str) -> LearnSessionOut:
    await study.lock()
    catalog = await curriculum.load_catalog(study.db)
    unit = catalog.unit(slug)
    work = unit_steps.UnitWork(catalog, unit, await mastery.unit_rows(study.db, study.owner.id))
    progress = mastery.learner_path(work.rows, catalog, study.now())
    if not catalog.bases(unit) or catalog.status(unit, progress).state in {"locked", "paused"}:
        raise service.step_unavailable()
    scope = f"base:{slug}"
    if row := await service.active(study, scope):
        return await service.snapshot(study, row)
    sid = uuid.uuid4()
    choices = await unit_steps.unit_picks(
        study.db, study.owner, work, "base_check", await service.unit_picker(study, work, sid)
    )
    items = await picking.materialize(study.db, choices)
    row = await service.create(
        study, SessionSpec(sid, "base_check", scope, slug, unit.section_slug), items
    )
    return await service.snapshot(study, row)


class MistakeOut(LearnOut):
    item_id: str = Field(description="Идентификатор задания с неверным ответом")
    unit_slug: str | None = Field(description="Код связанного юнита, если он определён")
    source: str = Field(description="Занятие, в котором допущена ошибка")
    correct_days: int = Field(description="Число разных дней с верным похожим ответом")


class MistakeGroup(LearnOut):
    code: str = Field(description="Код ошибки или резервный ключ навыка или шаблона")
    items: list[MistakeOut] = Field(description="Открытые ошибки этого типа")


class MistakesOut(LearnOut):
    groups: list[MistakeGroup] = Field(description="Открытые ошибки по типам")


async def list_mistakes(study: Study) -> MistakesOut:
    grouped: defaultdict[str, list[MistakeOut]] = defaultdict(list)
    for entry in await mistakes.open_entries(study.db, study.owner.id):
        code = entry.code or entry.skill or entry.template_id or "other"
        grouped[code].append(
            MistakeOut(
                item_id=entry.item_id,
                unit_slug=entry.unit_slug,
                source=entry.source,
                correct_days=len(entry.correct_days),
            )
        )
    return MistakesOut(
        groups=[MistakeGroup(code=code, items=items) for code, items in grouped.items()]
    )


async def _mistake_choices(
    study: Study,
    catalog: curriculum.Catalog,
    picker: Picker,
    count: int,
) -> list[Choice]:
    entries = await mistakes.open_entries(study.db, study.owner.id)
    pool = await learning_items(
        study.db, {link for entry in entries if (link := mistakes.link(entry)) is not None}
    )
    original = {entry.item_id for entry in entries}
    choices: list[Choice] = []
    for entry in entries:
        if len(choices) >= count:
            break
        unit = catalog.units.get(entry.unit_slug or "")
        link = mistakes.link(entry)
        if unit is None or not catalog.is_visible(unit) or link is None:
            continue
        refs = [
            ref
            for ref in pool
            if ref.id not in original and ref.matches(link) and picker.accepts(ref)
        ]
        if refs:
            choices.extend(
                picking.unit_choices(
                    picker.pick(refs, Pick(catalog.subject_of(unit).slug, 1)),
                    catalog,
                    unit,
                    hints=True,
                )
            )
    return choices


async def _warmup_reviews(
    study: Study,
    catalog: curriculum.Catalog,
    picker: Picker,
    count: int,
) -> list[Choice]:
    due = await reviews.due_reviews(study.db, study.owner.id, local_today(study.now()))
    choices: list[Choice] = []
    for review in due:
        unit = catalog.units.get(review.unit_slug)
        if unit is None or not catalog.is_visible(unit):
            continue
        needed = study.settings.learn_review_questions
        if len(choices) + needed > count:
            break
        pool = await learning_items(study.db, curriculum.links(unit))
        if len([ref for ref in pool if picker.accepts(ref)]) >= needed:
            refs = picker.pick(pool, Pick(catalog.subject_of(unit).slug, needed))
            choices.extend(picking.unit_choices(refs, catalog, unit, review=True))
    return choices


async def _mixed_choices(
    study: Study,
    catalog: curriculum.Catalog,
    picker: Picker,
    remaining: int,
) -> list[Choice]:
    progress = await mastery.read_path(study.db, study.owner.id, catalog, study.now())
    units = [
        unit
        for unit in catalog.units.values()
        if catalog.is_visible(unit)
        and catalog.status(unit, progress).state not in {"locked", "paused"}
    ]
    pool = await learning_items(
        study.db, {link for unit in units for link in curriculum.links(unit)}
    )
    choices: list[Choice] = []
    candidate_units = sorted(units, key=lambda unit: picking.position(f"{picker.seed}:{unit.slug}"))
    for unit in candidate_units[:remaining]:
        refs = [ref for ref in picking.for_unit(pool, unit) if picker.accepts(ref)]
        if refs:
            choices.extend(
                picking.unit_choices(
                    picker.pick(refs, Pick(catalog.subject_of(unit).slug, 1)),
                    catalog,
                    unit,
                    hints=True,
                )
            )
    return choices


async def start_mix(study: Study, *, only_mistakes: bool) -> LearnSessionOut:
    await mastery.lock_owner(study.db, study.owner)
    kind = "mistakes" if only_mistakes else "warmup"
    if active := await service.active(study, kind):
        return await service.snapshot(study, active)
    catalog = await curriculum.load_catalog(study.db)
    sid = uuid.uuid4()
    picker = await service.session_picker(
        study, sid, await mastery.seen_items(study.db, study.owner)
    )
    limit = study.settings.learn_warmup_questions
    choices = [] if only_mistakes else await _warmup_reviews(study, catalog, picker, limit)
    choices.extend(await _mistake_choices(study, catalog, picker, limit - len(choices)))
    if not only_mistakes and len(choices) < limit:
        choices.extend(await _mixed_choices(study, catalog, picker, limit - len(choices)))
    if not choices:
        raise picking.unavailable()
    items = await picking.materialize(study.db, choices)
    deadline = (
        None
        if only_mistakes
        else study.now() + timedelta(minutes=study.settings.learn_warmup_minutes)
    )
    row = await service.create(study, SessionSpec(sid, kind, kind, deadline_at=deadline), items)
    return await service.snapshot(study, row)
