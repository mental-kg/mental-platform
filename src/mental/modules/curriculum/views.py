"""Представления пути и библиотеки. Правила видимости находятся в каталоге."""

from mental.modules.curriculum import service
from mental.modules.curriculum.content import Color, Source, TheoryBlock
from mental.modules.curriculum.models import Section, Subject, Unit
from mental.modules.curriculum.schemas import (
    CLOSED_STATES,
    AnimationOut,
    CharacterOut,
    LearnSectionOut,
    LearnUnitOut,
    LibraryBlock,
    LibraryOut,
    LibrarySource,
    LibraryUnit,
    PathOut,
    PrerequisiteOut,
    SectionState,
    SectionTestOut,
    SubjectOut,
    UnitDetailsOut,
)
from mental.modules.curriculum.service import Catalog, LearnerPath


def subject_out(catalog: Catalog, subject: Subject, progress: LearnerPath) -> SubjectOut:
    character = catalog.characters[subject.slug]
    units = catalog.subject_units(subject.slug)
    return SubjectOut(
        slug=subject.slug,
        title=subject.title,
        ort_part=subject.ort_part,
        published=subject.published,
        character=CharacterOut(
            slug=character.slug, name=character.name, is_active=character.is_active
        ),
        units_closed=sum(catalog.status(unit, progress).state in CLOSED_STATES for unit in units),
        units_total=len(units),
        assessment=progress.assessments.get(subject.slug, "insufficient"),
    )


def unit_out(catalog: Catalog, unit: Unit, progress: LearnerPath) -> LearnUnitOut:
    status = catalog.status(unit, progress)
    animation = AnimationOut.model_validate({"loop": None, "tap": None} | unit.character_animation)
    return LearnUnitOut(
        slug=unit.slug,
        number=unit.number,
        title=unit.title,
        color=Color.model_validate(unit.color),
        animation_key=animation.key,
        character_animation=animation,
        state=status.state,
        closed_by_test=status.state == "closed_by_test",
        reason=status.reason,
    )


def _section_out(
    section: Section, units: list[LearnUnitOut], progress: LearnerPath
) -> LearnSectionOut:
    test = service.section_test(section)
    status: SectionState = (
        "test_available" if all(unit.state in CLOSED_STATES for unit in units) else "open"
    )
    return LearnSectionOut(
        slug=section.slug,
        label=section.label,
        title=section.title,
        assessment=progress.assessments.get(section.slug, "insufficient"),
        section_test=SectionTestOut(
            title=test.title,
            color=test.color,
            animation_key=test.character_animation.key,
            character_animation=AnimationOut.model_validate(test.character_animation.model_dump()),
            status=progress.sections.get(section.slug, status),
        ),
        units=units,
    )


def path(catalog: Catalog, slug: str, progress: LearnerPath) -> PathOut:
    subject = catalog.subject(slug)
    sections: list[LearnSectionOut] = []
    for section in catalog.sections.values():
        if section.subject_slug == slug and (units := catalog.section_units(section.slug)):
            sections.append(
                _section_out(section, [unit_out(catalog, u, progress) for u in units], progress)
            )
    return PathOut(
        subject=subject_out(catalog, subject, progress), version=subject.version, sections=sections
    )


def details(catalog: Catalog, slug: str, progress: LearnerPath) -> UnitDetailsOut:
    unit = catalog.unit(slug)
    step = catalog.status(unit, progress).step
    return UnitDetailsOut(
        **unit_out(catalog, unit, progress).model_dump(by_alias=False),
        section_slug=unit.section_slug,
        subject_slug=catalog.subject_of(unit).slug,
        current_step=step,
        next_step={
            "entry": "theory_or_mini_test",
            "theory": "practice",
            "practice": "mini_test",
            "mini_test": "close_or_fix",
            "fixing": "mini_test",
            "prerequisites": "resume_or_revisit_base",
            "rework_theory": "rework_practice",
            "rework_practice": "rework_test",
            "rework_test": "close_or_retry",
        }.get(step or ""),
        prerequisites=[
            PrerequisiteOut(
                slug=base.slug, title=base.title, state=catalog.status(base, progress).state
            )
            for base in catalog.bases(unit)
        ],
    )


def blocks(unit: Unit) -> list[LibraryBlock]:
    return [
        LibraryBlock.from_block(TheoryBlock.model_validate(block)) for block in unit.theory or []
    ]


def library(
    catalog: Catalog,
    slug: str,
    course_theory: dict[str, list[LibraryBlock]] | None = None,
) -> LibraryOut:
    _ = catalog.subject(slug)
    course_theory = course_theory or {}
    return LibraryOut(
        subject=slug,
        units=[
            LibraryUnit(
                slug=unit.slug,
                title=unit.title,
                section_slug=unit.section_slug,
                source=LibrarySource.from_source(Source.model_validate(unit.source)),
                theory=blocks(unit) or course_theory.get(unit.slug, []),
            )
            for unit in catalog.subject_units(slug)
        ],
    )
