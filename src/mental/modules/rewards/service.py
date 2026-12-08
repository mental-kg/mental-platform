"""Начисления и серия по дням Бишкека. Источники идут через публичные сервисы."""

from collections import Counter
from datetime import date, datetime, time, timedelta
from uuid import UUID, uuid4

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.clock import KG_TZ, local_today
from mental.core.settings import Settings
from mental.modules.accounts.api import OwnerRef
from mental.modules.learning.service import activity_days
from mental.modules.learning_goals.service import get_goals
from mental.modules.mastery import service as mastery
from mental.modules.rewards.models import ActivityDay, Streak, XpLedger
from mental.modules.rewards.schemas import LearnMeOut, LearnStreakOut
from mental.modules.sessions.events import StepFinished
from mental.modules.sessions.schemas import SessionResultOut

_DAY = timedelta(days=1)
_REASON = {
    "rework_theory": "theory",
    "rework_practice": "practice",
    "rework_test": "mini_test",
    "base_check": "fixing",
}


def _week(day: date) -> tuple[int, int]:
    year, week, _ = day.isocalendar()
    return year, week


def evaluate(days: set[date], today: date, weekly: int) -> tuple[LearnStreakOut, list[str]]:
    previous = None
    run = best = 0
    used: Counter[tuple[int, int]] = Counter()
    frozen: list[str] = []

    def bridge(former: date, latter: date) -> bool:
        gap = (latter - former).days
        if gap <= 1:
            return True
        missed = former + _DAY
        if gap - 1 == 1 and used[_week(missed)] < weekly:
            used[_week(missed)] += 1
            frozen.append(missed.isoformat())
            return True
        return False

    for day in sorted(day for day in days if day <= today):
        run = run + 1 if previous is not None and bridge(previous, day) else 1
        best = max(best, run)
        previous = day
    current = run if previous is not None and bridge(previous, today) else 0
    return LearnStreakOut(
        current=current,
        best=best,
        active_today=today in days,
        last_active=previous,
        freezes_left=max(0, weekly - used[_week(today)]),
    ), frozen


async def activity_dates(db: AsyncSession, user_id: UUID) -> set[date]:
    saved = await db.scalars(select(ActivityDay.day).where(ActivityDay.user_id == user_id))
    return set(saved) | await activity_days(db, user_id)


async def activity_revision(db: AsyncSession, user_id: UUID) -> tuple[int, date | None]:
    row = (
        await db.execute(
            select(func.count(ActivityDay.day), func.max(ActivityDay.day)).where(
                ActivityDay.user_id == user_id
            )
        )
    ).one()
    return row[0], row[1]


async def _persist_streak(
    db: AsyncSession,
    user_id: UUID,
    today: date,
    settings: Settings,
    *,
    active: date | None = None,
) -> LearnStreakOut:
    known = set(await db.scalars(select(ActivityDay.day).where(ActivityDay.user_id == user_id)))
    legacy = await activity_days(db, user_id)
    added = legacy - known
    if active is not None and active not in known:
        added.add(active)
    if added:
        _ = await db.execute(
            insert(ActivityDay)
            .values([{"user_id": user_id, "day": day} for day in added])
            .on_conflict_do_nothing()
        )
    streak, frozen = evaluate(known | added, today, settings.learn_streak_weekly_freezes)
    row = await db.get(Streak, user_id)
    if row is None:
        row = Streak(user_id=user_id)
        db.add(row)
    row.current, row.best, row.last_active = streak.current, streak.best, streak.last_active
    row.freeze_days = frozen
    await db.flush()
    return streak


async def _award(db: AsyncSession, event: StepFinished, xp: int, reason: str) -> int:
    if xp <= 0:
        return 0
    granted = await db.scalar(
        insert(XpLedger)
        .values(
            user_id=event.user_id,
            event_key=event.key,
            reason=reason,
            xp=xp,
            awarded_at=event.at,
        )
        .on_conflict_do_nothing()
        .returning(XpLedger.xp)
    )
    return granted or 0


async def on_step(
    db: AsyncSession,
    event: StepFinished,
    settings: Settings,
    result: SessionResultOut | None,
) -> None:
    if result is not None and not result.reviews:
        return
    reason = _REASON.get(event.kind, event.kind)
    points = settings.learn_xp.get(reason, 0)
    if event.first_pass:
        points += settings.learn_xp_first_mini_pass
    xp = await _award(db, event, points, reason)
    today = local_today(event.at)
    derived = await _persist_streak(db, event.user_id, today, settings, active=today)
    if result is not None:
        result.xp = xp
        result.streak_current = derived.current


async def on_plan_completed(db: AsyncSession, user_id: UUID, day: date, settings: Settings) -> None:
    at = datetime.combine(day, time(), KG_TZ)
    await _award(
        db, StepFinished(user_id, "day", f"plan:{day}", at), settings.learn_xp.get("day", 0), "day"
    )


async def me(db: AsyncSession, user_id: UUID, now: datetime, settings: Settings) -> LearnMeOut:
    await mastery.lock_owner(db, OwnerRef("user", user_id))
    today = local_today(now)
    streak = await _persist_streak(db, user_id, today, settings)
    xp = await db.scalar(select(func.sum(XpLedger.xp)).where(XpLedger.user_id == user_id))
    goals = await get_goals(db, user_id)
    days = max(0, (goals.exam_date - today).days) if goals.exam_date is not None else None
    return LearnMeOut(
        xp=xp or 0,
        streak=streak,
        daily_minutes=goals.daily_minutes or settings.learn_daily_minutes,
        days_until_exam=days,
    )


async def anonymize(db: AsyncSession, user_id: UUID) -> None:
    anonymous = uuid4()
    for table in (ActivityDay, Streak, XpLedger):
        _ = await db.execute(
            update(table).where(table.user_id == user_id).values(user_id=anonymous)
        )
