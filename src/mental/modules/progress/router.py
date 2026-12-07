"""API прогресса и частичной правки учебной цели."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from mental.core.clock import local_today
from mental.core.error_docs import errors
from mental.core.ratelimit import rate_limit
from mental.db.tx import transaction
from mental.modules.curriculum.router import UnitSlug
from mental.modules.learning_goals import service as goal_service
from mental.modules.learning_goals.schemas import GoalsIn, GoalsOut
from mental.modules.progress import config, service
from mental.modules.progress.schemas import GoalPatch, OverviewOut, ProgressHistoryOut
from mental.modules.sessions import activities
from mental.modules.sessions.router import COMMON, MUTATION, READ, WRITE, StudentStudy
from mental.modules.sessions.schemas import LearnSessionOut

router = APIRouter(prefix="/api/v1", tags=["progress"])


@router.get(
    "/progress/overview",
    dependencies=READ,
    summary="Мой прогресс",
    description="Тренировочный прогноз, карта тем, активность, пробники и занятия ученика.",
    responses=errors(*COMMON, "busy"),
)
async def overview(study: StudentStudy) -> OverviewOut:
    async with transaction(study.db):
        return await service.overview(study)


@router.get(
    "/progress/history",
    dependencies=READ,
    summary="История для сводки прогресса",
    description="Завершённые занятия с учтёнными ответами и временем, новые первыми.",
    responses=errors(*COMMON),
)
async def history(
    study: StudentStudy,
    limit: Annotated[int, Query(ge=1, le=100, description="Занятий на страницу")] = 20,
    offset: Annotated[int, Query(ge=0, description="Смещение")] = 0,
) -> ProgressHistoryOut:
    return await service.history(study, limit, offset)


@router.patch(
    "/me/goal",
    dependencies=[*WRITE, Depends(rate_limit("progress_goal", 30, 60))],
    summary="Изменить цель подготовки",
    description="Меняет переданные поля. Null очищает поле. Предметные цели сохраняются.",
    responses=errors(*MUTATION, "goals_invalid_date", "goals_version_conflict"),
)
async def goal(body: GoalPatch, study: StudentStudy) -> GoalsOut:
    async with transaction(study.db):
        before = await goal_service.lock_goals(study.db, study.owner.id)
        fields = body.model_fields_set
        return await goal_service.replace_goals(
            study.db,
            study.owner.id,
            GoalsIn.model_validate(
                {
                    "revision": before.revision if body.revision is None else body.revision,
                    "mainTargetScore": body.goal_score
                    if "goal_score" in fields
                    else before.main_target_score,
                    **(
                        {"mainTargetScoreRange": body.goal_score_range}
                        if "goal_score_range" in fields
                        else {}
                    ),
                    "examDate": body.exam_date if "exam_date" in fields else before.exam_date,
                    "dailyMinutes": body.minutes_per_day
                    if "minutes_per_day" in fields
                    else before.daily_minutes,
                    "subjectTargets": dict(before.subject_targets),
                }
            ),
            local_today(study.now()),
        )


@router.post(
    "/progress/topics/{slug}/practice",
    dependencies=WRITE,
    summary="Потренировать тему из сводки",
    description="Открывает или продолжает подборку из десяти заданий одного юнита.",
    responses=errors(
        *MUTATION, "learn_unit_not_found", "learn_step_unavailable", "learn_bank_unavailable"
    ),
)
async def practice(slug: UnitSlug, study: StudentStudy) -> LearnSessionOut:
    async with transaction(study.db):
        return await activities.start_unit_activity(
            study, slug, review=False, practice_size=config.PRACTICE_SIZE
        )
