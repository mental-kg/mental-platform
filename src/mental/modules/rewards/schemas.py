"""Сводка ученика в программе v2."""

import datetime
from datetime import date

from pydantic import Field

from mental.modules.curriculum.schemas import LearnOut


class LearnStreakOut(LearnOut):
    current: int = Field(description="Длина действующей серии в днях занятий")
    best: int = Field(description="Самая длинная серия ученика")
    active_today: bool = Field(description="Есть ли завершённый шаг за сегодня по Бишкеку")
    last_active: date | None = Field(description="Дата последнего занятия по Бишкеку")
    freezes_left: int = Field(description="Оставшиеся заморозки текущей недели")


class LearnMeOut(LearnOut):
    xp: int = Field(description="Суммарное число XP в новой программе", examples=[45])
    streak: LearnStreakOut = Field(description="Текущая и лучшая серия ученика")
    daily_minutes: int = Field(description="Дневная цель по минутам", examples=[30])
    days_until_exam: int | None = Field(
        description="Дни до указанной даты ОРТ, null без даты", examples=[74]
    )


class StreakDay(LearnOut):
    date: datetime.date = Field(description="День по Бишкеку")
    done: bool = Field(description="В этот день засчитана активность")


class StreakSummary(LearnOut):
    current: int = Field(description="Текущая серия")
    best: int = Field(description="Лучшая серия")
    done_today: bool = Field(description="Сегодня есть засчитанная активность")
    week: list[StreakDay] = Field(description="Последние семь дней, сегодня последний")


class StreakCalendar(LearnOut):
    month: str = Field(description="Календарный месяц YYYY-MM")
    active_dates: list[date] = Field(description="Даты засчитанной активности")
    active_days_count: int = Field(description="Число дней с активностью за месяц")
