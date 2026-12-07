"""Расчёты прогресса без зависимостей от базы и транспорта."""

import math
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from itertools import groupby

from mental.modules.exam.scoring import js_round
from mental.modules.progress import config as c
from mental.modules.progress.schemas import Basis, TopicState


@dataclass(frozen=True, slots=True)
class Attempt:
    day: date
    session: str
    source: str
    correct: bool


@dataclass(frozen=True, slots=True)
class Mastery:
    score: float
    state: TopicState
    attempts: int
    due: date | None


def bounded(value: float, lo: float, hi: float) -> float:
    return min(hi, max(lo, value))


def weighted_accuracy(recent: Sequence[bool], prior: float | None, guess: float) -> float:
    answers = recent[-c.WINDOW :]
    if not answers:
        return prior if prior is not None else guess
    weights = [0.5 ** (i / c.HALF_LIFE) for i in range(len(answers))]
    hits = sum(
        weight for weight, correct in zip(weights, reversed(answers), strict=True) if correct
    )
    prior_weight = 0.5 ** (len(answers) / c.HALF_LIFE) if prior is not None else 0
    return (hits + (prior or 0) * prior_weight) / (sum(weights) + prior_weight)


def topic_mastery(attempts: Sequence[Attempt], guess: float) -> Mastery:
    diagnostics = [row.correct for row in attempts if row.source == "diagnostic"]
    prior = sum(diagnostics) / len(diagnostics) if diagnostics else None
    recent: list[bool] = []
    due: date | None = None
    interval = 0
    score = weighted_accuracy(recent, prior, guess)
    groups = groupby(
        (row for row in attempts if row.source != "diagnostic"), lambda row: row.session
    )
    for _, group in groups:
        batch = list(group)
        days = batch[-1].day
        hits = [row.correct for row in batch]
        recent.extend(hits)
        score = weighted_accuracy(recent, prior, guess)
        mastered = (
            score >= c.MASTERED_AT
            and len(recent) >= c.MIN_MASTERED
            and sum(recent[-c.RECENT_FOR_MASTERY :]) >= c.CORRECT_FOR_MASTERY
        )
        review = due is not None and (
            batch[-1].source == "review" or (batch[-1].source == "free_practice" and days >= due)
        )
        if not mastered or (review and sum(hits) / len(hits) < c.MASTERED_AT):
            due, interval = None, 0
        elif due is None:
            due = days + timedelta(days=c.REVIEW_DAYS[0])
        elif review:
            interval = min(interval + 1, len(c.REVIEW_DAYS) - 1)
            due = days + timedelta(days=c.REVIEW_DAYS[interval])
    state: TopicState = "mastered" if due is not None else "learning" if attempts else "new"
    return Mastery(score, state, len(attempts), due)


def scaled(raw: int) -> int:
    if c.RAW_TO_SCALED is not None:
        return c.RAW_TO_SCALED[raw]
    return js_round(raw * c.SCALE_MAX / c.TOTAL_QUESTIONS)


def goal_mastery(mastery: float, raw: int, goal: int | None) -> float | None:
    if goal is None:
        return None
    need = next(
        (count for count in range(c.TOTAL_QUESTIONS + 1) if scaled(count) >= goal),
        c.TOTAL_QUESTIONS,
    )
    return bounded(mastery + (need - raw) / c.TOTAL_QUESTIONS, 0, 0.95)


@dataclass(frozen=True, slots=True)
class Estimate:
    basis: Basis
    point: int
    low: int
    high: int


def estimate(raw: int, answered: int, diagnostic: int | None, mocks: Sequence[int]) -> Estimate:
    basis: Basis
    if mocks:
        basis, width = "mocks", 6
        average = (2 * mocks[0] + mocks[1]) / 3 if len(mocks) > 1 else mocks[0]
        point = js_round(0.6 * average + 0.4 * scaled(raw))
    elif answered >= c.MIN_FORECAST_ANSWERS:
        basis, point = "practice", scaled(raw)
        width = int(bounded(js_round(10 * math.sqrt(200 / answered)), 5, 14))
    elif diagnostic is not None:
        basis, point, width = "diagnostic", diagnostic, 14
    else:
        return Estimate("none", 0, 0, 0)
    point = int(bounded(point, 0, c.SCALE_MAX))
    return Estimate(basis, point, max(0, point - width), min(c.SCALE_MAX, point + width))
