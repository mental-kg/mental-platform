"""Собирает учебную оценку и согласованные сводку и историю ученика."""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from statistics import median
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.clock import local_today
from mental.db.tx import after_commit, bounded_locks
from mental.modules.curriculum import service as curriculum
from mental.modules.exam.scoring import js_round
from mental.modules.learning_goals import service as goals_service
from mental.modules.mastery import service as mastery_service
from mental.modules.mastery.queries import diagnostic_point
from mental.modules.progress import cache, metrics, records
from mental.modules.progress import config as c
from mental.modules.progress.models import ForecastSnapshot
from mental.modules.progress.schemas import (
    DayOut,
    ForecastPoint,
    OverviewOut,
    ProgressForecastOut,
    ProgressHistoryOut,
    ProgressSectionOut,
    ProgressTopicOut,
    WeakTopicOut,
    WeekOut,
)
from mental.modules.rewards.service import activity_dates, evaluate
from mental.modules.sessions.service import Study

DAY = timedelta(days=1)
WEEK = timedelta(days=7)
SKILL_WINDOW = timedelta(days=30)


@dataclass(frozen=True, slots=True)
class UnitScore:
    topic: ProgressTopicOut
    weight: float | None
    mastery: metrics.Mastery
    previous: metrics.Mastery


def _accuracy(samples: list[records.Sample]) -> float | None:
    count = sum(answer.total for answer in samples)
    return sum(answer.correct for answer in samples) / count if count else None


def _week_start(day: date) -> date:
    return day - DAY * day.weekday()


async def _unit_scores(
    study: Study, catalog: curriculum.Catalog, data: records.Observations, now: datetime
) -> list[UnitScore]:
    today = local_today(now)
    path = await mastery_service.read_path(study.db, study.owner.id, catalog, now)
    units: list[UnitScore] = []
    for unit in catalog.units.values():
        section = c.section_key(catalog.subject_of(unit).slug)
        if section is None or not catalog.is_visible(unit):
            continue
        answers = data.topics.get(unit.slug, [])
        guess = c.SECTIONS[section][3]
        current = metrics.topic_mastery(answers, guess)
        previous = metrics.topic_mastery(
            [item for item in answers if item.day <= today - SKILL_WINDOW], guess
        )
        recent = [item.correct for item in answers if item.day > today - SKILL_WINDOW]
        units.append(
            UnitScore(
                ProgressTopicOut(
                    id=unit.slug,
                    section=section,
                    title=unit.title,
                    state=current.state,
                    accuracy=sum(recent) / len(recent) if recent else None,
                    review_in_days=max(0, (current.due - today).days) if current.due else None,
                    can_practice=catalog.status(unit, path).state not in {"locked", "paused"}
                    and bool(unit.bank),
                ),
                unit.ort_weight,
                current,
                previous,
            )
        )
    return units


def _weighted(units: list[UnitScore], *, previous: bool = False) -> float:
    weights = [unit.weight for unit in units if unit.weight is not None]
    # TODO(progress): уточнить веса тем по программе ОРТ. При отсутствии весов темы равны.
    default = sum(weights) / len(weights) if weights else 1.0
    weighted = [
        (unit.weight or default, unit.previous if previous else unit.mastery) for unit in units
    ]
    return sum(weight * skill.score for weight, skill in weighted) / sum(
        weight for weight, _ in weighted
    )


def _section(
    key: c.SectionKey, units: list[UnitScore], samples: list[records.Sample], today: date
) -> ProgressSectionOut:
    title, questions, minutes, guess = c.SECTIONS[key]
    recent = [row for row in samples if row.day > today - SKILL_WINDOW]
    previous = [row for row in samples if row.day <= today - SKILL_WINDOW]
    by_week: defaultdict[date, list[records.Sample]] = defaultdict(list)
    first = _week_start(today) - WEEK * 5
    for row in samples:
        if row.day >= first:
            by_week[_week_start(row.day)].append(row)
    times = [
        row.seconds
        for row in recent
        if row.seconds is not None and 0 < row.seconds <= c.MAX_ANSWER_SECONDS
    ]
    score = _weighted(units) if any(unit.mastery.attempts for unit in units) else _accuracy(samples)
    if score is None:
        score = guess
    earlier = (
        _weighted(units, previous=True)
        if any(unit.previous.attempts for unit in units)
        else _accuracy(previous)
    )
    return ProgressSectionOut(
        key=key,
        title=title,
        mastery=score,
        goal_mastery=None,
        predicted_correct=js_round(score * questions),
        questions=questions,
        delta30d=score - earlier if earlier is not None else None,
        accuracy30d=_accuracy(recent),
        accuracy_weekly=[
            value for week in sorted(by_week) if (value := _accuracy(by_week[week])) is not None
        ],
        avg_sec_per_q=median(times) if times else None,
        target_sec_per_q=round(minutes * 60 / questions, 1),
        answered=sum(item.total for item in samples),
    )


def _weak_topics(units: list[UnitScore]) -> list[WeakTopicOut]:
    ranked = sorted(
        (
            unit
            for unit in units
            if unit.mastery.attempts >= c.MIN_WEAK and unit.mastery.state != "mastered"
        ),
        key=lambda unit: (-(unit.weight or 1) * (1 - unit.mastery.score), unit.topic.id),
    )
    return [
        WeakTopicOut(
            id=unit.topic.id,
            section=unit.topic.section,
            title=unit.topic.title,
            accuracy=unit.topic.accuracy,
            attempts=unit.mastery.attempts,
            can_practice=unit.topic.can_practice,
        )
        for unit in ranked[:3]
    ]


async def _snapshots(
    db: AsyncSession, user: UUID, now: datetime, estimate: metrics.Estimate
) -> list[ForecastPoint]:
    week = _week_start(local_today(now))
    if estimate.basis != "none":
        stmt = insert(ForecastSnapshot).values(
            user_id=user, week_start=week, point=estimate.point, observed_at=now
        )
        async with bounded_locks(db):
            _ = await db.execute(
                stmt.on_conflict_do_update(
                    index_elements=[ForecastSnapshot.user_id, ForecastSnapshot.week_start],
                    set_={"point": stmt.excluded.point, "observed_at": stmt.excluded.observed_at},
                    where=ForecastSnapshot.observed_at <= stmt.excluded.observed_at,
                )
            )
    rows = await db.execute(
        select(ForecastSnapshot.week_start, ForecastSnapshot.point)
        .where(
            ForecastSnapshot.user_id == user,
            ForecastSnapshot.week_start.between(week - WEEK * (c.HISTORY_WEEKS - 1), week),
        )
        .order_by(ForecastSnapshot.week_start)
    )
    return [ForecastPoint(date=row.week_start, point=row.point) for row in rows]


async def _forecast(
    study: Study,
    goals: goals_service.Goals,
    data: records.Observations,
    sections: list[ProgressSectionOut],
    now: datetime,
) -> ProgressForecastOut:
    today = local_today(now)
    raw = sum(section.predicted_correct for section in sections)
    answered = sum(
        sample.total
        for item in data.records
        for sample in item.samples
        if sample.source not in {"diagnostic", "mock"}
    )
    value = metrics.estimate(
        raw,
        answered,
        await diagnostic_point(study.db, study.owner.id, now),
        [mock.score for mock in data.mocks[:2]],
    )
    points = await _snapshots(study.db, study.owner.id, now, value)
    month_ago = _week_start(today) - WEEK * 4
    prior = next((point.point for point in points if point.date == month_ago), None)
    for section in sections:
        section.goal_mastery = metrics.goal_mastery(section.mastery, raw, goals.main_target_score)
    return ProgressForecastOut(
        low=value.low,
        high=value.high,
        point=value.point,
        scale_min=0,
        scale_max=c.SCALE_MAX,
        goal=goals.main_target_score,
        exam_date=goals.exam_date,
        days_left=max(0, (goals.exam_date - today).days) if goals.exam_date is not None else None,
        month_delta=value.point - prior if prior is not None and value.basis != "none" else None,
        basis=value.basis,
        mocks_taken=len(data.mocks),
        history=points,
    )


def activity_days(activities: list[records.Record], today: date) -> list[DayOut]:
    by_day: defaultdict[date, list[records.Record]] = defaultdict(list)
    for item in activities:
        by_day[item.session.date].append(item)
    days = [today - DAY * offset for offset in range(6, -1, -1)]
    return [
        DayOut(
            date=day,
            label=c.WEEKDAYS[day.weekday()],
            minutes=sum(item.session.minutes for item in by_day[day]),
            tasks=sum(item.session.total for item in by_day[day]),
            is_today=day == today,
        )
        for day in days
    ]


async def _streak(study: Study, today: date) -> int:
    days = await activity_dates(study.db, study.owner.id)
    streak, _ = evaluate(days, today, study.settings.learn_streak_weekly_freezes)
    return streak.current


async def overview(study: Study) -> OverviewOut:
    now = study.now()
    today = local_today(now)
    user_id = study.owner.id
    goals = await goals_service.get_goals(study.db, user_id)
    key = cache.CacheKey(today, goals.revision, await cache.revision(study.db, user_id))
    if cached := cache.get(user_id, key):
        return cached
    catalog = await curriculum.load_catalog(study.db)
    data = await records.load(study.db, user_id, now, catalog)
    units = await _unit_scores(study, catalog, data, now)
    by_section: defaultdict[c.SectionKey, list[records.Sample]] = defaultdict(list)
    for item in data.records:
        for sample in item.samples:
            by_section[sample.section].append(sample)
    sections = [
        _section(key, [unit for unit in units if unit.topic.section == key], by_section[key], today)
        for key in c.SECTIONS
    ]
    output = OverviewOut(
        forecast=await _forecast(study, goals, data, sections, now),
        sections=sections,
        weak_topics=_weak_topics(units),
        topics=[unit.topic for unit in units],
        week=WeekOut(
            days=activity_days(data.records, today),
            goal_minutes_per_day=goals.daily_minutes or study.settings.learn_daily_minutes,
            streak=await _streak(study, today),
        ),
        mocks=data.mocks[:20],
        insight=None,
        recent=[item.session for item in data.records[:5]],
    )

    async def publish() -> None:
        cache.save(user_id, key, output)

    after_commit(study.db, publish)
    return output


async def history(study: Study, limit: int, offset: int) -> ProgressHistoryOut:
    catalog = await curriculum.load_catalog(study.db)
    data = await records.load(study.db, study.owner.id, study.now(), catalog)
    return ProgressHistoryOut(
        items=[item.session for item in data.records[offset : offset + limit]],
        total=len(data.records),
        next_offset=offset + limit if offset + limit < len(data.records) else None,
    )


async def anonymize(db: AsyncSession, user_id: UUID) -> None:
    cache.evict(user_id)
    _ = await db.execute(delete(ForecastSnapshot).where(ForecastSnapshot.user_id == user_id))
