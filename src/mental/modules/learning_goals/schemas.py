"""Схемы API целей ученика. Имена полей как во фронтенде (camelCase, как в study_plan)."""

from datetime import date, datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from mental.modules.accounts.schemas import Subject
from mental.modules.learning_goals.rules import (
    DAILY_MINUTES_MAX,
    DAILY_MINUTES_MIN,
    MAIN_SCORE_MAX,
    MAIN_SCORE_MIN,
    SUBJECT_SCORE_MAX,
    SUBJECT_SCORE_MIN,
)

SubjectScore = Annotated[int, Field(strict=True, ge=SUBJECT_SCORE_MIN, le=SUBJECT_SCORE_MAX)]
TargetScoreRange = Literal['110', '130_150', '150_180', '180_plus']
_RANGE_UPPER_SCORE: dict[TargetScoreRange, int] = {
    '110': 110,
    '130_150': 150,
    '150_180': 180,
    '180_plus': 180,
}

_MAIN = f"Желаемый балл основного ОРТ, {MAIN_SCORE_MIN}–{MAIN_SCORE_MAX}. null — не задан"
_SUBJECTS = (
    "Цели по дополнительным предметам: {код предмета: балл "
    f"{SUBJECT_SCORE_MIN}–{SUBJECT_SCORE_MAX}}}. Коды как в профиле (`subjects` в `/me`): math, "
    "physics, chemistry, biology, geography, history_kg, russian_language, kyrgyz_language, "
    "english, literature. Пусто — целей по предметам нет"
)
_EXAM_DATE = "Дата экзамена (ГГГГ-ММ-ДД), не раньше сегодняшнего дня по Бишкеку. null — не задана"
_MINUTES = (
    f"Сколько минут в день ученик готов заниматься, {DAILY_MINUTES_MIN}–{DAILY_MINUTES_MAX}. "
    "null — не задано"
)


class GoalsOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    revision: int = Field(
        ge=0, description="Версия целей: 0 — ещё не задавали. Её присылают в `PUT`"
    )
    mainTargetScore: int | None = Field(description=_MAIN, examples=[200])  # noqa: N815
    mainTargetScoreRange: TargetScoreRange | None = Field(  # noqa: N815
        description="Выбранный на анкете диапазон. null — задан точный балл или цель не выбрана"
    )
    subjectTargets: dict[Subject, int] = Field(  # noqa: N815
        description=_SUBJECTS, examples=[{"physics": 80, "chemistry": 70}]
    )
    examDate: date | None = Field(description=_EXAM_DATE, examples=["2027-05-20"])  # noqa: N815
    dailyMinutes: int | None = Field(description=_MINUTES, examples=[45])  # noqa: N815
    updatedAt: datetime | None = Field(  # noqa: N815
        description="Когда цели менялись последний раз (UTC). null — ещё не задавали"
    )
    notice: str = Field(
        description=(
            "Постоянный текст для экрана целей: целевой балл — желание ученика, а не гарантия "
            "результата. Показывать рядом с полями"
        )
    )


class GoalsIn(BaseModel):
    """Цели целиком: каждое поле обязательно, «не задано» — явный null (или {} у предметов)."""

    model_config = ConfigDict(extra="forbid")

    revision: int = Field(strict=True, ge=0, description="Версия целей, которую видел ученик")
    mainTargetScore: int | None = Field(  # noqa: N815
        strict=True, ge=MAIN_SCORE_MIN, le=MAIN_SCORE_MAX, description=_MAIN, examples=[200]
    )
    mainTargetScoreRange: TargetScoreRange | None = Field(  # noqa: N815
        default=None,
        description="Диапазон из анкеты. Совместно с диапазоном сохраняется верхняя граница",
    )
    subjectTargets: dict[Subject, SubjectScore] = Field(  # noqa: N815
        description=_SUBJECTS, examples=[{"physics": 80, "chemistry": 70}]
    )
    examDate: date | None = Field(description=_EXAM_DATE, examples=["2027-05-20"])  # noqa: N815
    dailyMinutes: int | None = Field(  # noqa: N815
        strict=True,
        ge=DAILY_MINUTES_MIN,
        le=DAILY_MINUTES_MAX,
        description=_MINUTES,
        examples=[45],
    )

    @model_validator(mode="after")
    def validate_target_range(self) -> Self:
        if (
            self.mainTargetScoreRange is not None
            and self.mainTargetScore != _RANGE_UPPER_SCORE[self.mainTargetScoreRange]
        ):
            raise ValueError("mainTargetScore должен совпадать с верхней границей диапазона")
        return self
