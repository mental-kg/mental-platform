"""Снимок каталога читается пакетно. Прогресс передаётся отдельно от учебного контента."""

from collections import defaultdict
from dataclasses import dataclass, field

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.errors import AppError
from mental.db.tx import bounded_locks
from mental.modules.bank.learning import BankLink, template_topics
from mental.modules.courses.content import load_catalog as load_course_catalog
from mental.modules.curriculum.content import IMPORT_LOCK, SectionTestSpec
from mental.modules.curriculum.models import Character, Section, Subject, Unit, UnitPrerequisite
from mental.modules.curriculum.schemas import Assessment, LibraryBlock, SectionState, UnitState


@dataclass(frozen=True)
class UnitStatus:
    state: UnitState
    step: str | None = None
    reason: str | None = None


@dataclass
class LearnerPath:
    units: dict[str, UnitStatus] = field(default_factory=dict[str, UnitStatus])
    sections: dict[str, SectionState] = field(default_factory=dict[str, SectionState])
    assessments: dict[str, Assessment] = field(default_factory=dict[str, Assessment])


@dataclass
class Catalog:
    subjects: dict[str, Subject]
    characters: dict[str, Character]
    sections: dict[str, Section]
    units: dict[str, Unit]
    prerequisites: dict[str, list[str]]

    def subject(self, slug: str) -> Subject:
        row = self.subjects.get(slug)
        if row is None or not row.published:
            raise AppError("learn_subject_not_found", "Предмет не найден", 404)
        return row

    def section(self, slug: str) -> Section:
        row = self.sections.get(slug)
        if row is None or not self.section_units(slug):
            raise AppError("learn_section_not_found", "Секция не найдена", 404)
        return row

    def unit(self, slug: str) -> Unit:
        row = self.units.get(slug)
        if row is None or not self.is_visible(row):
            raise AppError("learn_unit_not_found", "Юнит не найден", 404)
        return row

    def is_visible(self, unit: Unit) -> bool:
        return unit.published and self.subject_of(unit).published

    def subject_of(self, unit: Unit) -> Subject:
        return self.subjects[self.sections[unit.section_slug].subject_slug]

    def subject_units(self, slug: str) -> list[Unit]:
        return [
            unit
            for unit in self.units.values()
            if self.subject_of(unit).slug == slug and self.is_visible(unit)
        ]

    def section_units(self, slug: str) -> list[Unit]:
        return [
            unit
            for unit in self.units.values()
            if unit.section_slug == slug and self.is_visible(unit)
        ]

    def bases(self, unit: Unit) -> list[Unit]:
        return [
            self.units[slug]
            for slug in self.prerequisites.get(unit.slug, [])
            if self.is_visible(self.units[slug])
        ]

    def status(self, unit: Unit, progress: LearnerPath) -> UnitStatus:
        if current := progress.units.get(unit.slug):
            return current
        if any(
            progress.units.get(base.slug, UnitStatus("locked")).state
            not in ("closed", "closed_by_test")
            for base in self.bases(unit)
        ):
            return UnitStatus("locked", reason="Сначала пройдите основы")
        return UnitStatus("available", "entry")


def links(unit: Unit) -> list[BankLink]:
    return [BankLink.model_validate(link) for link in unit.bank]


def section_test(section: Section) -> SectionTestSpec:
    return SectionTestSpec.model_validate(section.section_test)


async def load_catalog(db: AsyncSession) -> Catalog:
    async with bounded_locks(db):
        _ = await db.execute(select(func.pg_advisory_xact_lock_shared(IMPORT_LOCK)))
    subjects = {
        row.slug: row
        for row in await db.scalars(select(Subject).order_by(Subject.order, Subject.slug))
    }
    characters = {
        row.subject_slug: row
        for row in await db.scalars(select(Character).order_by(Character.is_active, Character.slug))
    }
    sections = {
        row.slug: row
        for row in await db.scalars(select(Section).order_by(Section.order, Section.slug))
    }
    units = {
        row.slug: row
        for row in await db.scalars(
            select(Unit)
            .join(Section, Unit.section_slug == Section.slug)
            .order_by(Section.order, Unit.order, Unit.slug)
        )
    }
    prerequisites: defaultdict[str, list[str]] = defaultdict(list)
    pairs = await db.execute(
        select(UnitPrerequisite.unit_slug, UnitPrerequisite.prerequisite_slug).order_by(
            UnitPrerequisite.prerequisite_slug
        )
    )
    for unit, base in pairs:
        prerequisites[unit].append(base)
    return Catalog(subjects, characters, sections, units, dict(prerequisites))


async def library_theory(
    db: AsyncSession, catalog: Catalog, subject_slug: str
) -> dict[str, list[LibraryBlock]]:
    """Link published course explanations to library units through shared bank topics."""
    units = catalog.subject_units(subject_slug)
    course_catalog = load_course_catalog()
    course = next(
        (item for item in course_catalog.courses if item.subject == subject_slug), None
    )
    if course is None:
        return {}

    links_by_unit = {
        unit.slug: [BankLink.model_validate(link) for link in unit.bank] for unit in units
    }
    all_links = [link for links in links_by_unit.values() for link in links]
    course_skill_ids = {
        skill_id for activity in course.activities() for skill_id in activity.skills
    }
    template_topic_names = await template_topics(db, all_links)
    skill_topics = {
        skill_id: {
            (topic.section, topic.topic)
            for topic in course_catalog.skills[skill_id].bank
        }
        for skill_id in course_skill_ids
    }
    course_explanations = [
        (activity.title, activity.skills, activity.concept)
        for activity in course.activities()
        if activity.kind == "lesson" and activity.concept is not None
    ]
    output: dict[str, list[LibraryBlock]] = {}

    for unit in units:
        unit_links = links_by_unit[unit.slug]
        unit_topics: set[tuple[str, str]] = set()
        related_skills: set[str] = set()
        for link in unit_links:
            if link.template_id is not None:
                unit_topics.update(
                    (link.section, topic)
                    for topic in template_topic_names.get(link, set())
                )
                if link.template_id in course_skill_ids:
                    related_skills.add(link.template_id)
            if link.skill is not None:
                related_skills.update(
                    skill_id
                    for skill_id in course_skill_ids
                    if (
                        skill_id == link.skill or skill_id.endswith("_" + link.skill)
                    )
                    and any(
                        section == link.section for section, _ in skill_topics[skill_id]
                    )
                )
        related_skills.update(
            skill_id
            for skill_id, topics in skill_topics.items()
            if topics.intersection(unit_topics)
        )
        blocks = [
            LibraryBlock(
                title=title,
                kind="explain",
                text=concept,
                steps=[],
            )
            for title, skill_ids, concept in course_explanations
            if related_skills.intersection(skill_ids)
        ]
        if blocks:
            output[unit.slug] = blocks
    return output
