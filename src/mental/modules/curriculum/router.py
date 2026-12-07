"""Чтение учебной программы v2."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from mental.core.error_docs import errors
from mental.core.ratelimit import rate_limit
from mental.modules.accounts.api import (
    LIMIT_ERRORS,
    READS_PER_MINUTE,
    STUDENT_ERRORS,
    CtxDep,
    StudentDep,
)
from mental.modules.curriculum import service, views
from mental.modules.curriculum.schemas import LibraryOut, PathOut, SubjectsOut, UnitDetailsOut
from mental.modules.mastery import service as mastery

router = APIRouter(
    prefix="/api/v1/learn",
    tags=["learn"],
    dependencies=[Depends(rate_limit("learn_catalog", READS_PER_MINUTE, 60))],
)
_COMMON = (*STUDENT_ERRORS, *LIMIT_ERRORS, "busy")
SubjectSlug = Annotated[str, Path(description="Код предмета", max_length=64, examples=["math"])]
UnitSlug = Annotated[str, Path(description="Код юнита", max_length=64, examples=["math-u01"])]


@router.get(
    "/subjects",
    summary="Предметы программы",
    description="Список предметов по порядку для экрана обучения. Доступен ученику.",
    responses=errors(*_COMMON),
)
async def subjects(ctx: CtxDep, user: StudentDep) -> SubjectsOut:
    catalog = await service.load_catalog(ctx.db)
    progress = await mastery.read_path(ctx.db, user.id, catalog, ctx.runtime.now())
    return SubjectsOut(
        items=[
            views.subject_out(catalog, subject, progress) for subject in catalog.subjects.values()
        ]
    )


@router.get(
    "/subjects/{slug}/path",
    summary="Путь по предмету",
    description="Секции и опубликованные юниты по порядку, с состояниями и ключами анимации.",
    responses=errors(*_COMMON, "learn_subject_not_found", "validation_error"),
)
async def path(slug: SubjectSlug, ctx: CtxDep, user: StudentDep) -> PathOut:
    catalog = await service.load_catalog(ctx.db)
    progress = await mastery.read_path(ctx.db, user.id, catalog, ctx.runtime.now())
    return views.path(catalog, slug, progress)


@router.get(
    "/units/{slug}",
    summary="Учебный юнит",
    description="Детали опубликованного юнита, текущий шаг и состояние его основ.",
    responses=errors(*_COMMON, "learn_unit_not_found", "validation_error"),
)
async def unit(slug: UnitSlug, ctx: CtxDep, user: StudentDep) -> UnitDetailsOut:
    catalog = await service.load_catalog(ctx.db)
    return views.details(
        catalog, slug, await mastery.read_path(ctx.db, user.id, catalog, ctx.runtime.now())
    )


@router.get(
    "/library/{subject}",
    summary="Библиотека предмета",
    description=(
        "Опубликованные юниты с теорией из программы или связанных уроков курса "
        "и указанием источника."
    ),
    responses=errors(*_COMMON, "learn_subject_not_found", "validation_error"),
)
async def library(subject: SubjectSlug, ctx: CtxDep, user: StudentDep) -> LibraryOut:
    catalog = await service.load_catalog(ctx.db)
    course_theory = await service.library_theory(ctx.db, catalog, subject)
    return views.library(catalog, subject, course_theory)
