"""Контракт сводки прогресса. Даты — календарные дни в Бишкеке."""

import datetime
from typing import Literal

from pydantic import Field

from mental.modules.curriculum.schemas import LearnOut
from mental.modules.learning_goals.rules import (
    DAILY_MINUTES_MAX,
    DAILY_MINUTES_MIN,
    MAIN_SCORE_MAX,
    MAIN_SCORE_MIN,
)
from mental.modules.progress.config import SectionKey

Basis = Literal["none", "diagnostic", "practice", "mocks"]
TopicState = Literal["new", "learning", "mastered"]


class ForecastPoint(LearnOut):
    date: datetime.date = Field(description="Понедельник недели по Бишкеку")
    point: int = Field(description="Точечная тренировочная оценка")


class ProgressForecastOut(LearnOut):
    low: int = Field(description="Нижняя граница оценки")
    high: int = Field(description="Верхняя граница оценки")
    point: int = Field(description="Точечная тренировочная оценка; без данных равна нулю")
    scale_min: int = Field(description="Минимум тренировочной шкалы")
    scale_max: int = Field(description="Максимум тренировочной шкалы")
    goal: int | None = Field(description="Целевой балл ученика")
    exam_date: datetime.date | None = Field(description="Дата экзамена из цели ученика")
    days_left: int | None = Field(description="Число дней до заданной даты")
    month_delta: int | None = Field(description="Разница с оценкой четыре недели назад")
    basis: Basis = Field(description="Какие данные достаточны для оценки")
    mocks_taken: int = Field(description="Число завершённых пробников ученика")
    history: list[ForecastPoint] = Field(description="Недельные оценки от старых к новым")


class ProgressSectionOut(LearnOut):
    key: SectionKey = Field(description="Код раздела")
    title: str = Field(description="Название раздела")
    mastery: float = Field(description="Взвешенное освоение тем, доля от 0 до 1")
    goal_mastery: float | None = Field(description="Ориентир освоения для целевого балла")
    predicted_correct: int = Field(description="Ожидаемое число верных по разделу")
    questions: int = Field(description="Число заданий раздела основного ОРТ")
    delta_30d: float | None = Field(alias="delta30d", description="Изменение освоения за 30 дней")
    accuracy_30d: float | None = Field(alias="accuracy30d", description="Доля верных за 30 дней")
    accuracy_weekly: list[float] = Field(description="Точность до шести недель с ответами")
    avg_sec_per_q: float | None = Field(description="Медиана времени ответа за 30 дней, секунды")
    target_sec_per_q: float = Field(description="Справочные секунды на вопрос основного ОРТ")
    answered: int = Field(description="Число ответов учтённых занятий за всё время")


class ProgressTopicOut(LearnOut):
    id: str = Field(description="Код темы программы")
    section: SectionKey = Field(description="Код раздела ОРТ")
    title: str = Field(description="Название темы")
    state: TopicState = Field(description="Состояние освоения темы")
    accuracy: float | None = Field(description="Доля верных ответов за 30 дней")
    review_in_days: int | None = Field(description="Дней до повторения, 0 — можно повторять")
    can_practice: bool = Field(description="Для темы доступен запуск практики")


class WeakTopicOut(LearnOut):
    id: str = Field(description="Код темы программы")
    section: SectionKey = Field(description="Код раздела ОРТ")
    title: str = Field(description="Название темы")
    accuracy: float | None = Field(description="Доля верных ответов за 30 дней")
    attempts: int = Field(description="Число учтённых ответов по теме")
    can_practice: bool = Field(description="Для темы доступен запуск практики")


class DayOut(LearnOut):
    date: datetime.date = Field(description="День по Бишкеку")
    label: str = Field(description="Короткое название дня недели")
    minutes: int = Field(description="Минуты подтверждённых занятий")
    tasks: int = Field(description="Ответы, вошедшие в историю занятий этого дня")
    is_today: bool = Field(description="Сегодня по Бишкеку")


class WeekOut(LearnOut):
    days: list[DayOut] = Field(description="Последние семь дней, сегодня последний")
    goal_minutes_per_day: int = Field(description="План минут в день")
    streak: int = Field(description="Текущая серия занятий")


class MockSection(LearnOut):
    correct: int = Field(description="Верные ответы в результате пробника")
    questions: int = Field(description="Всего вопросов раздела варианта")


class MockOut(LearnOut):
    id: str = Field(description="Идентификатор завершённого пробника")
    date: datetime.date = Field(description="Дата завершения по Бишкеку")
    kind: Literal["short", "full"] = Field(description="Формат пробника")
    score: int = Field(description="Балл тренировочного пробника Mental")
    sections: dict[SectionKey, MockSection] = Field(description="Результаты по разделам")


class InsightOut(LearnOut):
    good: str = Field(description="Что получилось за неделю")
    weak: str = Field(description="Какую тему стоит подтянуть")
    plan: str = Field(description="Предложение для следующей недели")


class ProgressSessionOut(LearnOut):
    id: str = Field(description="Идентификатор занятия или попытки")
    title: str = Field(description="Название занятия")
    date: datetime.date = Field(description="Дата завершения по Бишкеку")
    minutes: int = Field(description="Время занятия в минутах")
    correct: int = Field(description="Верных ответов в занятии")
    total: int = Field(description="Ответов в занятии")


class OverviewOut(LearnOut):
    forecast: ProgressForecastOut = Field(description="Тренировочная оценка и цель ученика")
    sections: list[ProgressSectionOut] = Field(description="Освоение, точность и темп по разделам")
    weak_topics: list[WeakTopicOut] = Field(description="До трёх приоритетных тем")
    topics: list[ProgressTopicOut] = Field(description="Карта опубликованных тем")
    week: WeekOut = Field(description="Активность последних семи дней")
    mocks: list[MockOut] = Field(description="Последние результаты пробников")
    insight: InsightOut | None = Field(description="Опциональные итоги недели")
    recent: list[ProgressSessionOut] = Field(description="Пять последних завершённых занятий")


class ProgressHistoryOut(LearnOut):
    items: list[ProgressSessionOut] = Field(description="Завершённые занятия, новые первыми")
    total: int = Field(description="Количество завершённых занятий")
    next_offset: int | None = Field(description="Смещение для следующей страницы")


class GoalPatch(LearnOut):
    revision: int | None = Field(default=None, ge=0, description="Версия целей для записи")
    goal_score: int | None = Field(
        default=None, ge=MAIN_SCORE_MIN, le=MAIN_SCORE_MAX, description="Целевой балл"
    )
    goal_score_range: Literal['110', '130_150', '150_180', '180_plus'] | None = Field(
        default=None, description="Выбранный диапазон цели из анкеты"
    )
    exam_date: datetime.date | None = Field(default=None, description="Дата основного ОРТ")
    minutes_per_day: int | None = Field(
        default=None, ge=DAILY_MINUTES_MIN, le=DAILY_MINUTES_MAX, description="Минуты в день"
    )
