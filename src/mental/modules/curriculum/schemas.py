"""Контракт каталога v2."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from mental.modules.curriculum.content import Color, Part, Source, TheoryBlock

UnitState = Literal[
    "locked",
    "available",
    "entry",
    "learning",
    "mini_test",
    "fixing",
    "closed",
    "closed_by_test",
    "paused",
    "needs_help",
    "reopened",
]
SectionState = Literal["open", "test_available", "rework", "passed"]
Assessment = Literal["strong", "medium", "gap", "insufficient"]
CLOSED_STATES = frozenset({"closed", "closed_by_test"})


class LearnOut(BaseModel):
    model_config = ConfigDict(
        extra="forbid", alias_generator=to_camel, validate_by_name=True, serialize_by_alias=True
    )


class CharacterOut(LearnOut):
    slug: str = Field(description="Постоянный код персонажа", examples=["pi"])
    name: str = Field(description="Имя персонажа", examples=["Пи"])
    is_active: bool = Field(description="Показывать ли персонажа ученику")


class SubjectOut(LearnOut):
    slug: str = Field(description="Постоянный код предмета", examples=["math"])
    title: str = Field(description="Название предмета", examples=["Математика"])
    ort_part: Part = Field(description="Часть ОРТ, в которую входит предмет")
    published: bool = Field(description="Предмет опубликован для учеников")
    character: CharacterOut = Field(description="Персонаж предмета")
    units_closed: int = Field(description="Число закрытых опубликованных юнитов")
    units_total: int = Field(description="Число опубликованных юнитов")
    assessment: Assessment = Field(
        default="insufficient", description="Последняя оценка предмета по диагностике"
    )


class SubjectsOut(LearnOut):
    items: list[SubjectOut] = Field(description="Предметы и их прогресс в порядке программы")


class AnimationOut(LearnOut):
    key: str = Field(description="Ключ анимации в интерфейсе", examples=["pi_u01"])
    name: str = Field(description="Название сцены персонажа")
    loop: str | None = Field(description="Описание повторяющейся сцены")
    tap: str | None = Field(description="Описание реакции на нажатие")


class LearnUnitOut(LearnOut):
    slug: str = Field(description="Постоянный код юнита", examples=["math-u01"])
    number: int = Field(description="Номер юнита в предмете")
    title: str = Field(description="Название юнита в программе", examples=["Свойства чисел"])
    color: Color = Field(description="Цвета юнита из программы")
    animation_key: str = Field(description="Ключ сцены персонажа для юнита")
    character_animation: AnimationOut = Field(description="Название и описание сцены персонажа")
    state: UnitState = Field(description="Состояние юнита у ученика")
    closed_by_test: bool = Field(description="Засчитан ли юнит по тесту секции")
    reason: str | None = Field(description="Причина блокировки или паузы, если она есть")


class PrerequisiteOut(LearnOut):
    slug: str = Field(description="Код опубликованного юнита-основы")
    title: str = Field(description="Название основы")
    state: UnitState = Field(description="Текущее состояние основы у ученика")


class UnitDetailsOut(LearnUnitOut):
    section_slug: str = Field(description="Код секции юнита")
    subject_slug: str = Field(description="Код предмета юнита")
    current_step: str | None = Field(
        description="Шаг, который ученик может открыть сейчас", examples=["entry"]
    )
    next_step: str | None = Field(description="Какой шаг последует после текущего")
    prerequisites: list[PrerequisiteOut] = Field(description="Видимые основы и их состояния")


class SectionTestOut(LearnOut):
    title: str = Field(description="Название теста секции")
    color: Color = Field(description="Цвета карточки теста секции")
    animation_key: str = Field(description="Ключ сцены завершения секции")
    character_animation: AnimationOut = Field(description="Описание сцены завершения секции")
    status: SectionState = Field(
        description="Открыт, доступен тест, нужна доработка или секция сдана"
    )


class LearnSectionOut(LearnOut):
    slug: str = Field(description="Постоянный код секции", examples=["math-s1"])
    label: str = Field(description="Номер секции для показа")
    title: str = Field(description="Название секции")
    assessment: Assessment = Field(
        default="insufficient", description="Последняя оценка секции по диагностике"
    )
    section_test: SectionTestOut = Field(description="Тест секции, его оформление и статус")
    units: list[LearnUnitOut] = Field(description="Опубликованные юниты в порядке прохождения")


class PathOut(LearnOut):
    subject: SubjectOut = Field(description="Сведения о предмете и прогрессе")
    version: int = Field(description="Версия опубликованной учебной программы", examples=[2])
    sections: list[LearnSectionOut] = Field(
        description="Секции с опубликованными юнитами в порядке программы"
    )


class LibrarySource(LearnOut):
    book: str = Field(description="Название книги, указанной в программе")
    start_page: int = Field(description="Начальная страница темы в книге")

    @classmethod
    def from_source(cls, source: Source) -> "LibrarySource":
        return cls(book=source.book, start_page=source.start_page)


class LibraryBlock(LearnOut):
    title: str | None = Field(default=None, description="Заголовок блока, если он задан")
    kind: str = Field(
        description="Вид блока теории: объяснение, пример, конспект или другой материал"
    )
    text: str = Field(description="Текст блока теории")
    steps: list[str] = Field(description="Шаги решения примера в заданном порядке")
    item_id: str | None = Field(
        default=None, description="Задание банка для блока с проверкой ответа"
    )
    url: str | None = Field(
        default=None, description="Ссылка на видео, если она добавлена в программу"
    )

    @classmethod
    def from_block(cls, block: TheoryBlock) -> "LibraryBlock":
        return cls(
            kind=block.kind,
            text=block.text,
            steps=block.steps,
            item_id=block.item_id,
            url=block.url,
        )


class LibraryUnit(LearnOut):
    slug: str = Field(description="Постоянный код юнита")
    title: str = Field(description="Название юнита")
    section_slug: str = Field(description="Код секции юнита")
    source: LibrarySource = Field(description="Книга и страница материала")
    theory: list[LibraryBlock] = Field(description="Опубликованные блоки теории и конспекты")


class LibraryOut(LearnOut):
    subject: str = Field(description="Код предмета библиотеки")
    units: list[LibraryUnit] = Field(description="Материалы опубликованных юнитов предмета")
