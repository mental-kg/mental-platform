"""Параметры тренировочной оценки и справочный темп основного ОРТ."""

from typing import Final, Literal

from mental.modules.exam.scoring import MAXIMUM_POINTS

SectionKey = Literal["math", "analogies", "reading", "grammar"]

# Число вопросов и минуты: брошюра ЦООМО для зимнего приёма 2025, стр. 6.
# https://testing.kg/media/uploads/2025/11/14/brosh_rus_2025.pdf
# Априорные вероятности — по числу вариантов ответов в тренировочном банке Mental.
SECTIONS: Final[dict[SectionKey, tuple[str, int, int, float]]] = {
    "math": ("Математика", 60, 90, 0.225),
    "analogies": ("Аналогии и дополнение", 30, 30, 0.25),
    "reading": ("Чтение и понимание", 30, 60, 0.25),
    "grammar": ("Практическая грамматика", 30, 35, 0.25),
}
TOTAL_QUESTIONS: Final = sum(part[1] for part in SECTIONS.values())
SCALE_MAX: Final = MAXIMUM_POINTS
# TODO(progress): калибровка по официальной шкале. Сейчас шкала тренировочных пробников Mental.
RAW_TO_SCALED: Final[dict[int, int] | None] = None
WINDOW: Final = 20
HALF_LIFE: Final = 10
MASTERED_AT: Final = 0.8
MIN_MASTERED: Final = 8
MIN_WEAK: Final = 5
RECENT_FOR_MASTERY: Final = 5
CORRECT_FOR_MASTERY: Final = 4
REVIEW_DAYS: Final = (3, 7, 14, 30)
MIN_FORECAST_ANSWERS: Final = 30
PRACTICE_SIZE: Final = 10
MAX_ANSWER_SECONDS: Final = 600
HISTORY_WEEKS: Final = 9
CACHE_TTL_SECONDS: Final = 300
WEEKDAYS: Final = ("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс")


def section_key(value: str | None) -> SectionKey | None:
    for key in SECTIONS:
        if key == value:
            return key
    return None
