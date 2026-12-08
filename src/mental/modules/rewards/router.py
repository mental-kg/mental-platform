"""Сводка ученика, XP и серия новой программы."""

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Query

from mental.core.clock import local_today
from mental.core.error_docs import errors
from mental.db.tx import transaction
from mental.modules.rewards import service
from mental.modules.rewards.schemas import LearnMeOut, StreakCalendar, StreakDay, StreakSummary
from mental.modules.sessions.router import COMMON, READ, StudentStudy

router = APIRouter(prefix="/api/v1", tags=["learn"], dependencies=READ)


@router.get(
    "/learn/me",
    summary="Мои XP, серия и цель",
    description="Очки, активность по Бишкеку, дневная цель и дни до даты ОРТ.",
    responses=errors(*COMMON, "busy"),
)
async def me(study: StudentStudy) -> LearnMeOut:
    async with transaction(study.db):
        return await service.me(study.db, study.owner.id, study.now(), study.settings)


@router.get(
    "/me/streak",
    summary="Серия занятий",
    description="Текущая серия, лучшая серия и дни занятий за неделю по Бишкеку.",
    responses=errors(*COMMON),
)
async def streak(study: StudentStudy) -> StreakSummary:
    today = local_today(study.now())
    days = await service.activity_dates(study.db, study.owner.id)
    value, _ = service.evaluate(days, today, study.settings.learn_streak_weekly_freezes)
    week = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
    return StreakSummary(
        current=value.current,
        best=value.best,
        done_today=value.active_today,
        week=[StreakDay(date=day, done=day in days) for day in week],
    )


@router.get(
    "/me/streak/calendar",
    summary="Календарь занятий",
    description="Дни засчитанной активности в выбранном месяце по Бишкеку.",
    responses=errors(*COMMON),
)
async def calendar(
    study: StudentStudy,
    month: Annotated[
        str, Query(pattern=r"^[2-9][0-9]{3}-(?:0[1-9]|1[0-2])$", description="Месяц YYYY-MM")
    ],
) -> StreakCalendar:
    days = await service.activity_dates(study.db, study.owner.id)
    today = local_today(study.now())
    selected = sorted(day for day in days if day <= today and day.isoformat().startswith(month))
    return StreakCalendar(month=month, active_dates=selected, active_days_count=len(selected))
