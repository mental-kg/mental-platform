"""Нормализованные завершённые занятия и подтверждённые ответы для сводки и истории."""

import math
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.clock import local_today
from mental.modules.curriculum.service import Catalog
from mental.modules.exam.content import LEARNING_SUBJECT_BY_SECTION
from mental.modules.exam.queries import AnsweredQuestion, CompletedExam, answered_questions
from mental.modules.learning import service as legacy
from mental.modules.mastery.queries import observations
from mental.modules.progress.config import SECTIONS, SectionKey, section_key
from mental.modules.progress.metrics import Attempt
from mental.modules.progress.schemas import MockOut, MockSection, ProgressSessionOut
from mental.modules.sessions.queries import completed_sessions


@dataclass(frozen=True, slots=True)
class Sample:
    section: SectionKey
    day: date
    source: str
    correct: int
    total: int = 1
    seconds: float | None = None


@dataclass(frozen=True, slots=True)
class Record:
    completed_at: datetime
    session: ProgressSessionOut
    samples: list[Sample]


@dataclass(frozen=True, slots=True)
class Observations:
    records: list[Record]
    topics: dict[str, list[Attempt]]
    mocks: list[MockOut]


@dataclass(frozen=True, order=True, slots=True)
class _TopicAnswer:
    completed_at: datetime
    session_id: str
    answered_at: datetime
    sequence: int
    value: Attempt = field(compare=False)


def _mock(row: CompletedExam) -> MockOut:
    sections: dict[SectionKey, MockSection] = {
        key: MockSection(correct=0, questions=0) for key in SECTIONS
    }
    for result in legacy.exam_sections(row.sections):
        key = section_key(LEARNING_SUBJECT_BY_SECTION.get(result.section_id))
        if key is not None:
            sections[key].correct += result.correct
            sections[key].questions += result.total
    return MockOut(
        id=str(row.attempt_id),
        date=local_today(row.completed_at),
        kind=row.variant,
        score=row.points,
        sections=sections,
    )


def _record(
    item_id: str,
    title: str,
    at: datetime,
    minutes: int,
    samples: list[Sample],
) -> Record:
    return Record(
        at,
        ProgressSessionOut(
            id=item_id,
            title=title,
            date=local_today(at),
            minutes=minutes,
            correct=sum(value.correct for value in samples),
            total=sum(value.total for value in samples),
        ),
        samples,
    )


def _legacy_records(
    done: list[legacy.Done],
    answers: list[AnsweredQuestion],
    times: dict[int, float],
    now: datetime,
) -> list[Record]:
    samples_by_exam: defaultdict[str, list[Sample]] = defaultdict(list)
    for answer in answers:
        section = section_key(LEARNING_SUBJECT_BY_SECTION.get(answer.section_id))
        if section is not None:
            samples_by_exam[f"exam:{answer.attempt_id}"].append(
                Sample(
                    section,
                    local_today(answer.accepted_at),
                    "mock",
                    int(answer.correct),
                    seconds=times.get(answer.event_id) if answer.event_id is not None else None,
                )
            )
    records: list[Record] = []
    for item in done:
        if item.at > now:
            continue
        section = section_key(item.subject_id)
        if item.kind == "exam":
            samples = samples_by_exam.get(item.key, [])
        elif section is not None:
            samples = (
                [Sample(section, local_today(item.at), item.kind, item.correct, item.total)]
                if item.total
                else []
            )
        else:
            continue
        records.append(_record(item.key, item.title, item.at, item.minutes, samples))
    return records


async def load(db: AsyncSession, user: UUID, now: datetime, catalog: Catalog) -> Observations:
    done, exams = await legacy.progress_records(db, user)
    mock_answers = [row for row in await answered_questions(db, user) if row.completed_at <= now]
    final_mock_events = {row.event_id: row for row in mock_answers if row.event_id is not None}
    finished = {str(row.id): row for row in await completed_sessions(db, user, now)}
    events = await observations(db, user, now)
    topic_samples: defaultdict[str, list[_TopicAnswer]] = defaultdict(list)
    samples: defaultdict[str, list[Sample]] = defaultdict(list)
    mock_times: dict[int, float] = {}
    for event in events:
        source, _, remainder = event.key.partition(":")
        activity_id, _, sequence = remainder.partition(":")
        if not sequence.isascii() or not sequence.isdecimal():
            continue
        index = int(sequence)
        seconds = event.elapsed_ms / 1000
        correct = event.correct
        session = finished.get(activity_id)
        section_key_for_answer = section_key(event.subject_slug)
        if source == "session" and session is not None and section_key_for_answer is not None:
            samples[activity_id].append(
                Sample(
                    section_key_for_answer,
                    local_today(event.answered_at),
                    event.kind,
                    int(event.correct),
                    seconds=seconds,
                )
            )
            completed_at = session.finished_at
        elif source == "mock" and (answer := final_mock_events.get(index)) is not None:
            completed_at = answer.completed_at
            correct = answer.correct
            mock_times[index] = seconds
        else:
            continue
        if event.unit_slug is not None:
            topic_samples[event.unit_slug].append(
                _TopicAnswer(
                    completed_at,
                    activity_id,
                    event.answered_at,
                    index,
                    Attempt(local_today(completed_at), activity_id, event.kind, correct),
                )
            )
    records = _legacy_records(done, mock_answers, mock_times, now)
    for key, session in finished.items():
        at = session.finished_at
        if not samples[key]:
            continue
        unit = catalog.units.get(session.unit_slug or "")
        section = catalog.sections.get(session.section_slug or "")
        title = unit.title if unit else section.title if section else _session_title(session.kind)
        elapsed = min(
            max(0, (at - session.started_at).total_seconds()),
            sum(sample.seconds or 0 for sample in samples[key]),
        )
        records.append(_record(key, title, at, max(1, math.ceil(elapsed / 60)), samples[key]))
    records.sort(key=lambda item: (item.completed_at, item.session.id), reverse=True)
    return Observations(
        records,
        {slug: [row.value for row in sorted(answers)] for slug, answers in topic_samples.items()},
        [_mock(exam) for exam in exams if exam.completed_at <= now],
    )


def _session_title(kind: str) -> str:
    return {
        "diagnostic": "Диагностика",
        "warmup": "Разминка",
        "mistakes": "Работа над ошибками",
        "section_test": "Тест раздела",
        "review": "Повторение",
    }.get(kind, "Занятие")
