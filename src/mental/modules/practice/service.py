"""Движок практики: наборы, попытки, ответы, итог. Задания и проверка — только через bank.service.

Правила:
- вопросы — проверенные задания банка (`verified`) из разделов набора; черновики не выдаются;
- набор попытки детерминирован: зерно = ученик + набор + номер попытки, список фиксируется в
  `practice_attempt.item_ids`. Обновление страницы, другая вкладка и повторный «Начать» дают ту
  же открытую попытку и те же вопросы;
- ответ на вопрос один и окончательный: сразу после него раскрываются верный вариант, разбор и
  объяснение выбранного варианта (`mistake`/`why` из банка, если есть). Повтор того же ответа
  возвращает тот же разбор, другой вариант — 409;
- ключи и разборы до ответа не уходят клиенту: вопрос без ответа собирается из публичного вида
  банка, где их нет по конструкции;
- завершение требует ответа на каждый вопрос; повторное завершение возвращает тот же итог;
- набор чтения (`by_passage`) — один текст (у «одного текста» — отдельный, не пара) и его
  вопросы по порядку, а с `block` — блок как на ОРТ (2 отдельных текста и пара, вопросы каждого
  целиком); текст отдаёт `passages`
  (`GET /practice/attempts/{id}/passages`), снимок попытки не меняется. Набор открыт только с
  `passages_open=True` (настройка PRACTICE_READING_ENABLED): иначе он недоступен, как пустой;
- адаптивная сложность (`learning_goals.difficulty`, с 21.11): у ученика в каждом разделе
  непрерывный уровень θ (1–5), он обновляется после каждого ответа. Обычные наборы берут уровни
  заданий из распределения вокруг цели ~70% верных; нет заданий нужного уровня — этот же раздел
  добирает соседними, сначала ближайшими (`difficulty.ladder`): набор не короче, чем без
  сложности. Наборы чтения не меняются (текстов мало, вопросы текста разных уровней).

Функции не делают commit: транзакцией управляет вызывающий (роутер или модуль learning).

Внутренний API для модуля learning (`GET /learning`, `POST /learning/activities/complete`):
- `overview_sets(db, user_id)` — наборы основного ОРТ в формате `practice` фронтенда:
  `{id, subjectId, title, minutes, questions: [{id, prompt, options}]}`. Вопросы открытой
  попытки набора, а если её нет — вопросы, которые получит следующая попытка (тот же
  детерминированный выбор, попытка не создаётся); показанные вопросы запоминаются
  (`practice_preview`), чтобы отправка приняла их и после сдвига уровня ученика. Пустые
  наборы не попадают в список (фронтенд требует хотя бы один вопрос);
- `complete_set(db, user_id, set_id, answers, now)` — ответы на все вопросы попытки разом
  (`answers` = {id вопроса: буква}), завершение и итог в формате `ActivityCompletion`. Нет
  открытой попытки, а ответы на вопросы следующей — попытка создаётся здесь (ученик начал тест).
  Повтор тех же ответов на только что завершённую попытку возвращает тот же итог;
- `history(db, user_id)` — завершённые попытки для истории;
- `attempt_times(db, user_id)` — время начала, ответов и завершения попыток для минут.
Ошибки — AppError с кодами `practice_*` (справочник core/error_docs.py).
"""

import uuid
from collections import OrderedDict
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import distinct_on, insert
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.errors import AppError
from mental.db.tx import bounded_locks
from mental.modules.bank import service as bank
from mental.modules.bank.schemas import PublicItemOut
from mental.modules.learning_goals import difficulty
from mental.modules.practice.catalog import SETS, PracticeSet, get_set
from mental.modules.practice.models import PracticeAnswer, PracticeAttempt, PracticePreview
from mental.modules.practice.schemas import (
    PracticeAnswerIn,
    PracticeAnswerOut,
    PracticeAttemptOut,
    PracticeDifficultyOut,
    PracticeExplanationOut,
    PracticeLastResultOut,
    PracticeOptionOut,
    PracticePassageOut,
    PracticePassagesOut,
    PracticeProgressOut,
    PracticeQuestionOut,
    PracticeQuestionPassageOut,
    PracticeResultOut,
    PracticeReviewOut,
    PracticeSectionDifficultyOut,
    PracticeSetOut,
    PracticeSetsOut,
)

HISTORY_LIMIT = 200


# --- ошибки -------------------------------------------------------------------------------


def set_not_found() -> AppError:
    return AppError("practice_set_not_found", "Набор практики не найден", 404)


def set_unavailable() -> AppError:
    return AppError(
        "practice_set_unavailable", "В этом наборе пока нет заданий. Выберите другой", 409
    )


def attempt_not_found() -> AppError:
    return AppError("practice_attempt_not_found", "Попытка не найдена", 404)


def invalid_answer() -> AppError:
    return AppError("practice_invalid_answer", "Ответ не подходит к вопросу", 422)


def already_answered() -> AppError:
    return AppError(
        "practice_already_answered", "На этот вопрос уже ответили другим вариантом", 409
    )


def attempt_finished() -> AppError:
    return AppError("practice_attempt_finished", "Тест уже завершён", 409)


def incomplete() -> AppError:
    return AppError("practice_incomplete", "Ответьте на все вопросы, чтобы завершить тест", 409)


def not_finished() -> AppError:
    return AppError("practice_not_finished", "Итог появится после завершения теста", 409)


# --- наборы и выбор заданий ---------------------------------------------------------------


async def _section_counts(db: AsyncSession) -> dict[str, int]:
    """Число проверенных заданий по разделам (кэш банка, сбрасывается новым выпуском)."""
    counts, _ = await _section_counts_marked(db)
    return counts


async def _section_counts_marked(db: AsyncSession) -> tuple[dict[str, int], str | None]:
    """Счётчики разделов и метка выпуска банка, по которой они посчитаны."""
    rows, marker = await bank.sections_marked(db)
    counts: dict[str, int] = {}
    for row in rows:
        counts[row.section] = counts.get(row.section, 0) + row.count
    return counts, marker


Thetas = tuple[tuple[str, float], ...]  # (раздел, уровень ученика θ) по порядку


async def thetas_for(db: AsyncSession, user_id: uuid.UUID) -> Thetas:
    """Уровни ученика по разделам (адаптивная сложность, learning_goals.difficulty)."""
    return tuple(sorted((await difficulty.thetas_for(db, user_id)).items()))


async def get_difficulty(db: AsyncSession, user_id: uuid.UUID) -> PracticeDifficultyOut:
    """Сложность по разделам для показа: уровень заданий и подпись. Только чтение."""
    found = await difficulty.difficulty_for(db, user_id)
    out: list[PracticeSectionDifficultyOut] = []
    for section, title in difficulty.SECTIONS.items():
        state = found.sections[section]
        out.append(
            PracticeSectionDifficultyOut(
                section=section,
                title=title,
                level=round(state.target, 1),
                ability=round(state.theta, 1),
                answered=state.answered,
                reason=state.reason(),
            )
        )
    return PracticeDifficultyOut(sections=out)


# Выбор вопросов следующей попытки: (метка выпуска, набор, зерно, сложность) -> id вопросов. Выбор
# детерминирован зерном и заданиями банка, а задания меняет только импорт, который меняет и метку
# (bank.release_marker). Без кэша каждое открытие «Обучения» заново выбирало вопросы трёх наборов
# по одному запросу на вопрос (до 40 запросов к базе), хотя ответ тот же, пока ученик не начал
# попытку. Номер попытки входит в зерно: начатая или завершённая попытка даёт новый ключ.
# Уровни разделов входят в ключ: уровень сменился до начала попытки — вопросы другие.
_PICKS: OrderedDict[tuple[str, str, str, Thetas | None], tuple[str, ...]] = OrderedDict()
_PICKS_SIZE = 5000


async def _picked(  # noqa: PLR0913 - набор, зерно, счётчики, метка и сложность
    db: AsyncSession,
    practice_set: PracticeSet,
    seed: str,
    counts: dict[str, int],
    marker: str | None,
    *,
    thetas: Thetas | None = None,
) -> list[str]:
    """pick_items с кэшем по метке выпуска и уровням (нет метки — без кэша)."""
    if marker is None:
        return await pick_items(db, practice_set, seed, counts, thetas=thetas)
    own = None if thetas is None else tuple(p for p in thetas if p[0] in practice_set.sections)
    key = (marker, practice_set.id, seed, own)
    found = _PICKS.get(key)
    if found is not None:
        _PICKS.move_to_end(key)
        return list(found)
    picked = await pick_items(db, practice_set, seed, counts, thetas=thetas)
    _PICKS[key] = tuple(picked)
    if len(_PICKS) > _PICKS_SIZE:
        _ = _PICKS.popitem(last=False)
    return picked


def _available(
    practice_set: PracticeSet, counts: dict[str, int], passages_open: bool = False
) -> int:
    """Сколько вопросов будет в новой попытке (для набора по тексту — оценка сверху)."""
    if practice_set.by_passage and not passages_open:
        return 0
    return min(practice_set.size, sum(counts.get(section, 0) for section in practice_set.sections))


def seed_for(user_id: uuid.UUID, set_id: str, number: int) -> str:
    """Зерно выбора: одно и то же для ученика, набора и номера попытки."""
    return f"practice:{user_id}:{set_id}:{number}"


async def pick_items(
    db: AsyncSession,
    practice_set: PracticeSet,
    seed: str,
    counts: dict[str, int],
    *,
    thetas: Thetas | Mapping[str, float] | None = None,
) -> list[str]:
    """Задания попытки: по кругу из разделов набора, без повторов, детерминированно от зерна.

    Раздел, в котором задания кончились, выбывает из круга. Заданий меньше размера набора —
    попытка короче, но не пустая (пустую не создаём, см. start_attempt).

    `thetas` (уровни ученика по разделам): каждая позиция раздела получает уровень задания из
    распределения вокруг цели ~70% верных (`difficulty.levels_for_slots`, детерминированно от
    зерна); нет заданий этого уровня — соседних, сначала ближайших (`difficulty.ladder`).
    Раздел выбывает, только когда в нём нет заданий никакого уровня, поэтому набор той же длины
    и с тем же чередованием разделов, что без сложности. Раздела нет в `thetas` или None —
    выбор без границ (как до 21.11). Наборов чтения сложность не касается.
    """
    sections = [section for section in practice_set.sections if counts.get(section, 0) > 0]
    if practice_set.block is not None:
        return await _pick_block(db, practice_set, seed)
    if practice_set.by_passage:
        return await _pick_passage(db, practice_set, seed, sections)
    by_section: dict[str, float] = {} if thetas is None else dict(thetas)
    ladders: dict[str, list[tuple[_Band, ...]]] = {}
    for section in sections:
        if section in by_section:
            levels = difficulty.levels_for_slots(
                by_section[section], f"{seed}:{section}", practice_set.size
            )
            ladders[section] = [difficulty.ladder(level) for level in levels]
    return await _pick_ring(db, practice_set, seed, sections, ladders)


_Band = tuple[int, int] | None  # уровни банка (от, до) включительно; None — любые


async def _pick_ring(
    db: AsyncSession,
    practice_set: PracticeSet,
    seed: str,
    sections: list[str],
    ladders: Mapping[str, Sequence[Sequence[_Band]]] | None = None,
) -> list[str]:
    """Обычный набор: по кругу из `sections` (список меняется: пустые разделы выбывают).

    `ladders[раздел][k]` — границы уровней для k-го задания раздела по очереди: берётся из
    первой границы, где оно есть (каждая следующая шире и добирает нехватку прежних). Нет
    раздела — любые уровни."""
    # Очереди pick_next одним запросом на границу (шаг i: раздел по кругу, зерно seed:i); очереди
    # следующей границы спрашиваются, только если прежней не хватило. Раздел выпадает из круга,
    # только если в нём кончились задания: тогда шаг, которого нет в заготовке, спрашивается у
    # pick_next, как раньше. Результат тот же, что у цикла pick_next.
    depth = practice_set.size
    planned = [
        (sections[step % len(sections)], f"{seed}:{step}")
        for step in range(practice_set.size)
        if sections
    ]
    count = len(sections)

    def steps(section: str, index: int) -> Sequence[_Band]:
        found = (ladders or {}).get(section)
        return found[index] if found is not None and index < len(found) else (None,)

    planned_steps = {pair: steps(pair[0], step // count) for step, pair in enumerate(planned)}
    queues: dict[_Band, dict[tuple[str, str], bank.RingCandidates]] = {}

    async def queue_of(band: _Band, key: tuple[str, str]) -> bank.RingCandidates | None:
        if band not in queues:
            wants = [pair for pair in planned if band in planned_steps[pair]]
            low, high = band or (None, None)
            found = (
                await bank.ring_candidates(
                    db, wants, depth, min_difficulty=low, max_difficulty=high
                )
                if wants
                else []
            )
            queues[band] = dict(zip(wants, found, strict=True))
        return queues[band].get(key)

    picked: list[str] = []
    taken_in: dict[str, int] = {}
    turn = 0
    while len(picked) < practice_set.size and sections:
        section = sections[turn % len(sections)]
        step_seed = f"{seed}:{len(picked)}"
        found: str | None = None
        for band in steps(section, taken_in.get(section, 0)):
            found = _from_queue(await queue_of(band, (section, step_seed)), picked)
            if found == _ASK:
                low, high = band or (None, None)
                item = await bank.pick_next(
                    db,
                    section=section,
                    seed=step_seed,
                    options=bank.PickOptions(
                        exclude=tuple(picked), min_difficulty=low, max_difficulty=high
                    ),
                )
                found = None if item is None else item.id
            if found is not None:
                break
        if found is None:
            sections.remove(section)
            continue
        picked.append(found)
        taken_in[section] = taken_in.get(section, 0) + 1
        turn += 1
    return picked


_ASK = "\0ask"  # по заготовке ответа не получить: спросить pick_next


def _from_queue(queue: bank.RingCandidates | None, picked: Sequence[str]) -> str | None:
    """Первое задание очереди не из picked (как pick_next с exclude=picked).

    None — в разделе больше нет заданий; _ASK — заготовки мало или в ней равные rand_key (их
    порядок по id в базе может отличаться от Python)."""
    if queue is None:
        return _ASK
    taken = set(picked)
    for index, (item_id, rand_key) in enumerate(queue.items):
        if item_id in taken:
            continue
        tied = any(
            other_key == rand_key
            for other_index, (_, other_key) in enumerate(queue.items)
            if other_index != index
        )
        return _ASK if tied else item_id
    return None if queue.complete else _ASK


async def _pick_passage(
    db: AsyncSession, practice_set: PracticeSet, seed: str, sections: Sequence[str]
) -> list[str]:
    """Набор по тексту: случайный вопрос раздела задаёт текст, берутся вопросы ядра этого текста
    (как на ОРТ: 8 у отдельного, 14 у пары; дополнительные вопросы для уроков — нет).

    С `passage_kind` текст выбирается по зерну среди текстов этого вида (каждый текст равновероятен,
    а не пропорционален числу вопросов). Вопрос без текста (так быть не должно: импортёр требует
    passage_id) идёт один.
    """
    if practice_set.passage_kind is not None:
        for section in sections:
            for passage in await bank.passages_with_items(
                db, section=section, seed=f"{seed}:passage"
            ):
                if passage.kind == practice_set.passage_kind:
                    ids = await bank.passage_item_ids(db, passage.id, core_only=True)
                    return ids[: practice_set.size]
        return []
    for section in sections:
        first = await bank.pick_next(db, section=section, seed=f"{seed}:passage")
        if first is None:
            continue
        if first.passage_id is None:
            return [first.id]
        ids = await bank.passage_item_ids(db, first.passage_id, core_only=True)
        return ids[: practice_set.size] or [first.id]
    return []


async def _pick_block(db: AsyncSession, practice_set: PracticeSet, seed: str) -> list[str]:
    """Блок как на экзамене: block = (отдельных текстов, пар), из каждого текста — только ядро
    (8 + 8 + 14). Тексты — по зерну, без повторов;
    порядок: отдельные, затем пары. Не хватает текстов нужного вида — блока нет (пустой список)."""
    if practice_set.block is None:
        return []
    standalone, paired = practice_set.block
    wanted = {"standalone": standalone, "paired_views": paired}
    chosen: dict[str, list[str]] = {"standalone": [], "paired_views": []}
    for section in practice_set.sections:
        for passage in await bank.passages_with_items(db, section=section, seed=seed):
            bucket = chosen.get(passage.kind)
            if bucket is not None and len(bucket) < wanted[passage.kind]:
                bucket.append(passage.id)
    if any(len(chosen[kind]) < need for kind, need in wanted.items()):
        return []
    picked: list[str] = []
    for passage_id in [*chosen["standalone"], *chosen["paired_views"]]:
        picked += await bank.passage_item_ids(db, passage_id, core_only=True)
    return picked[: practice_set.size]


# --- чтение попыток -----------------------------------------------------------------------


async def _active(
    db: AsyncSession, user_id: uuid.UUID, set_id: str, *, lock: bool = False
) -> PracticeAttempt | None:
    query = (
        select(PracticeAttempt)
        .where(
            PracticeAttempt.user_id == user_id,
            PracticeAttempt.set_id == set_id,
            PracticeAttempt.status == "active",
        )
        .execution_options(populate_existing=True)
    )
    if lock:
        query = query.with_for_update()
    async with bounded_locks(db):
        return await db.scalar(query)


async def _owned(
    db: AsyncSession, user_id: uuid.UUID, attempt_id: uuid.UUID, *, lock: bool
) -> PracticeAttempt:
    """Попытка ученика. Чужая выглядит как несуществующая: 404."""
    query = (
        select(PracticeAttempt)
        .where(PracticeAttempt.id == attempt_id, PracticeAttempt.user_id == user_id)
        .execution_options(populate_existing=True)
    )
    if lock:
        query = query.with_for_update()
    async with bounded_locks(db):
        attempt = await db.scalar(query)
    if attempt is None:
        raise attempt_not_found()
    return attempt


async def _answers(db: AsyncSession, attempt_id: uuid.UUID) -> dict[str, PracticeAnswer]:
    rows = await db.scalars(select(PracticeAnswer).where(PracticeAnswer.attempt_id == attempt_id))
    return {row.item_id: row for row in rows}


async def _public_items(db: AsyncSession, item_ids: Collection[str]) -> dict[str, PublicItemOut]:
    """Публичные виды заданий (без ключей). Снятое из банка задание сюда не попадает."""
    return {item.id: item for item in await bank.get_public_items(db, item_ids)}


def _set_of(attempt: PracticeAttempt) -> PracticeSet:
    practice_set = get_set(attempt.set_id)
    if practice_set is None:  # pragma: no cover — набор убрали из каталога, попытка осталась
        raise attempt_not_found()
    return practice_set


def prompt_of(item: PublicItemOut) -> str:
    """Условие одной строкой: у сравнения величин колонки дописываются в конце."""
    if item.column_a is None and item.column_b is None:
        return item.stem
    return f"{item.stem}\n\nКолонка А: {item.column_a or ''}\nКолонка Б: {item.column_b or ''}"


def _review(row: PracticeAnswer) -> PracticeReviewOut:
    explanation = row.why if row.why else row.solution
    return PracticeReviewOut(
        selected_option_id=row.option_id,  # pyright: ignore[reportArgumentType] - буква из базы
        correct=row.is_correct,
        correct_option_id=row.correct_option_id,  # pyright: ignore[reportArgumentType]
        correct_text=row.correct_text,
        explanation=explanation,
        explanation_kind="option" if row.why else "solution",
        mistake=row.mistake,
        solution=row.solution,
    )


def _progress(
    item_ids: Sequence[str], answers: dict[str, PracticeAnswer], total: int
) -> PracticeProgressOut:
    answered = [answers[item_id] for item_id in item_ids if item_id in answers]
    return PracticeProgressOut(
        answered=len(answered),
        correct=sum(1 for row in answered if row.is_correct),
        total=total,
    )


def _result(attempt: PracticeAttempt, answers: dict[str, PracticeAnswer]) -> PracticeResultOut:
    if attempt.status != "finished" or attempt.finished_at is None:
        raise not_finished()
    rows = [answers[item_id] for item_id in attempt.item_ids if item_id in answers]
    return PracticeResultOut(
        attempt_id=attempt.id,
        set_id=attempt.set_id,
        correct=attempt.correct or 0,
        total=attempt.total or 0,
        completed=True,
        finished_at=attempt.finished_at,
        explanations=[
            PracticeExplanationOut(
                question_id=row.item_id,
                correct=row.is_correct,
                correct_option_id=row.correct_option_id,  # pyright: ignore[reportArgumentType]
                explanation=_review(row).explanation,
            )
            for row in rows
        ],
    )


async def snapshot(db: AsyncSession, attempt: PracticeAttempt) -> PracticeAttemptOut:
    practice_set = _set_of(attempt)
    items = await _public_items(db, attempt.item_ids)
    answers = await _answers(db, attempt.id)
    present = [item_id for item_id in attempt.item_ids if item_id in items]
    questions = [
        PracticeQuestionOut(
            id=item_id,
            position=index,
            topic=items[item_id].topic,
            prompt=prompt_of(items[item_id]),
            stem=items[item_id].stem,
            column_a=items[item_id].column_a,
            column_b=items[item_id].column_b,
            options=[
                PracticeOptionOut(id=option.id, text=option.text)
                for option in items[item_id].options
            ],
            figure=items[item_id].figure,
            review=_review(answers[item_id]) if item_id in answers else None,
        )
        for index, item_id in enumerate(present, start=1)
    ]
    finished = attempt.status == "finished"
    return PracticeAttemptOut(
        id=attempt.id,
        set_id=attempt.set_id,
        subject_id=practice_set.subject_id,
        title=practice_set.title,
        minutes=practice_set.minutes,
        number=attempt.number,
        status="finished" if finished else "active",
        started_at=attempt.started_at,
        finished_at=attempt.finished_at,
        questions=questions,
        progress=_progress(present, answers, len(present)),
        result=_result(attempt, answers) if finished else None,
    )


# --- наборы -------------------------------------------------------------------------------


async def list_sets(
    db: AsyncSession, user_id: uuid.UUID, *, passages_open: bool = False
) -> PracticeSetsOut:
    counts = await _section_counts(db)
    active = {
        row.set_id: row.id
        for row in await db.scalars(
            select(PracticeAttempt).where(
                PracticeAttempt.user_id == user_id, PracticeAttempt.status == "active"
            )
        )
    }
    last_rows = await db.scalars(
        select(PracticeAttempt)
        .where(PracticeAttempt.user_id == user_id, PracticeAttempt.status == "finished")
        .ext(distinct_on(PracticeAttempt.set_id))
        .order_by(PracticeAttempt.set_id, PracticeAttempt.finished_at.desc())
    )
    last = {
        row.set_id: PracticeLastResultOut(
            attempt_id=row.id,
            correct=row.correct or 0,
            total=row.total or 0,
            finished_at=row.finished_at,  # pyright: ignore[reportArgumentType] - finished
        )
        for row in last_rows
    }
    return PracticeSetsOut(
        sets=[
            PracticeSetOut(
                id=practice_set.id,
                subject_id=practice_set.subject_id,
                title=practice_set.title,
                group=practice_set.group,
                minutes=practice_set.minutes,
                question_count=_available(practice_set, counts, passages_open),
                available=_available(practice_set, counts, passages_open) > 0,
                active_attempt_id=active.get(practice_set.id),
                last_result=last.get(practice_set.id),
            )
            for practice_set in SETS
        ]
    )


async def _next_items(
    db: AsyncSession,
    user_id: uuid.UUID,
    practice_set: PracticeSet,
    counted: tuple[dict[str, int], str | None],
) -> tuple[int, list[str]]:
    """Номер и вопросы следующей попытки набора, без записи. Тот же выбор, что при создании.

    `counted` — счётчики разделов и метка выпуска (`_section_counts_marked`)."""
    last_number = await db.scalar(
        select(func.max(PracticeAttempt.number)).where(
            PracticeAttempt.user_id == user_id, PracticeAttempt.set_id == practice_set.id
        )
    )
    number = (last_number or 0) + 1
    counts, marker = counted
    seed = seed_for(user_id, practice_set.id, number)
    thetas = await thetas_for(db, user_id)
    return number, await _picked(db, practice_set, seed, counts, marker, thetas=thetas)


async def _ensure_active(  # noqa: PLR0913 - набор, время, чтение и показанные вопросы
    db: AsyncSession,
    user_id: uuid.UUID,
    practice_set: PracticeSet,
    now: datetime,
    passages_open: bool = False,
    *,
    shown: Sequence[str] | None = None,
) -> tuple[PracticeAttempt, bool]:
    """Открытая попытка набора: существующая или новая. (попытка, создана ли сейчас).

    Две вкладки одновременно: INSERT … ON CONFLICT DO NOTHING по уникальным индексам, вторая
    ждёт первую и читает её попытку. Номер и зерно у обеих одинаковые, поэтому и вопросы те же.
    `shown` — вопросы, которые показала сводка (проверены `_shown_matches`): попытка
    создаётся ровно с ними, а не с пересчитанным выбором.
    """
    existing = await _active(db, user_id, practice_set.id)
    if existing is not None:
        return existing, False
    if practice_set.by_passage and not passages_open:
        raise set_unavailable()
    number, item_ids = await _next_items(
        db, user_id, practice_set, await _section_counts_marked(db)
    )
    if shown is not None:
        item_ids = list(shown)
    if not item_ids:
        raise set_unavailable()
    inserted = await db.scalar(
        insert(PracticeAttempt)
        .values(
            id=uuid.uuid4(),
            user_id=user_id,
            set_id=practice_set.id,
            number=number,
            status="active",
            item_ids=item_ids,
            started_at=now,
        )
        .on_conflict_do_nothing()
        .returning(PracticeAttempt.id)
    )
    attempt = await _active(db, user_id, practice_set.id)
    if attempt is None:  # pragma: no cover — соседняя вкладка успела и начать, и завершить
        raise AppError("busy", "Сервис занят, попробуйте позже", 503)
    return attempt, inserted is not None


async def start_attempt(
    db: AsyncSession, user_id: uuid.UUID, set_id: str, now: datetime, *, passages_open: bool = False
) -> tuple[PracticeAttemptOut, bool]:
    """Начать тест набора или вернуть открытый. (снимок, создана ли новая попытка)."""
    practice_set = get_set(set_id)
    if practice_set is None:
        raise set_not_found()
    attempt, created = await _ensure_active(db, user_id, practice_set, now, passages_open)
    return await snapshot(db, attempt), created


async def get_attempt(
    db: AsyncSession, user_id: uuid.UUID, attempt_id: uuid.UUID
) -> PracticeAttemptOut:
    return await snapshot(db, await _owned(db, user_id, attempt_id, lock=False))


async def get_passages(
    db: AsyncSession, user_id: uuid.UUID, attempt_id: uuid.UUID
) -> PracticePassagesOut:
    """Тексты вопросов попытки. Чужая попытка — 404, как и снимок."""
    attempt = await _owned(db, user_id, attempt_id, lock=False)
    items = await _public_items(db, attempt.item_ids)
    present = [item_id for item_id in attempt.item_ids if item_id in items]
    wanted = {items[item_id].passage_id for item_id in present} - {None}
    passages = await bank.get_passages(db, {pid for pid in wanted if pid is not None})
    found = {passage.id for passage in passages}
    return PracticePassagesOut(
        attempt_id=attempt.id,
        passages=[PracticePassageOut.model_validate(passage.model_dump()) for passage in passages],
        questions=[
            PracticeQuestionPassageOut(
                question_id=item_id,
                passage_id=pid if (pid := items[item_id].passage_id) in found else None,
            )
            for item_id in present
        ],
    )


# --- ответ и завершение -------------------------------------------------------------------


class _OneAnswer:
    """Учёт попыток для bank.submit_answer: на вопрос попытки один ответ.

    Повтор отсекается раньше (строка practice_answer под блокировкой попытки), поэтому здесь
    всегда первая попытка из одной — банк сразу раскрывает ключ и разбор.
    """

    async def register(self, owner_key: str, item_id: str, max_attempts: int) -> int:
        del owner_key, item_id, max_attempts
        return 1


async def _record(
    db: AsyncSession, attempt: PracticeAttempt, item_id: str, option_id: str, now: datetime
) -> PracticeAnswer:
    """Проверка в банке и запись ответа. Попытка уже заблокирована вызывающим."""
    try:
        graded = await bank.submit_answer(
            db,
            _OneAnswer(),
            bank.SubmitRequest(
                owner_key=str(attempt.id), item_id=item_id, option_id=option_id, max_attempts=1
            ),
        )
    except (bank.BankItemNotFoundError, bank.BankOptionError):
        raise invalid_answer() from None
    if graded.correct is None or graded.correct_text is None or graded.solution is None:
        raise AppError("busy", "Сервис занят, попробуйте позже", 503)  # pragma: no cover
    row = PracticeAnswer(
        attempt_id=attempt.id,
        item_id=item_id,
        option_id=graded.selected,
        is_correct=graded.is_correct,
        correct_option_id=graded.correct,
        correct_text=graded.correct_text,
        solution=graded.solution,
        mistake=graded.mistake,
        why=graded.why,
        answered_at=now,
    )
    # Уровень раздела — до записи ответа (история его ещё не содержит), в той же транзакции.
    # Повтор того же ответа сюда не доходит (answer/complete_set отдают сохранённый).
    await difficulty.record_answers(db, attempt.user_id, [(item_id, graded.is_correct)], now)
    db.add(row)
    await db.flush()
    return row


async def answer(
    db: AsyncSession,
    user_id: uuid.UUID,
    attempt_id: uuid.UUID,
    body: PracticeAnswerIn,
    now: datetime,
) -> PracticeAnswerOut:
    """Ответ на один вопрос: проверка, запись, разбор. Повтор того же варианта — тот же разбор."""
    attempt = await _owned(db, user_id, attempt_id, lock=True)
    if body.question_id not in attempt.item_ids:
        raise invalid_answer()
    answers = await _answers(db, attempt.id)
    existing = answers.get(body.question_id)
    if existing is not None:
        if existing.option_id != body.option_id:
            raise already_answered()
        row = existing
    else:
        if attempt.status != "active":
            raise attempt_finished()
        row = await _record(db, attempt, body.question_id, body.option_id, now)
        answers[row.item_id] = row
    items = await _public_items(db, attempt.item_ids)
    present = [item_id for item_id in attempt.item_ids if item_id in items]
    return PracticeAnswerOut(
        question_id=row.item_id,
        review=_review(row),
        progress=_progress(present, answers, len(present)),
    )


async def _close(
    db: AsyncSession, attempt: PracticeAttempt, answers: dict[str, PracticeAnswer], now: datetime
) -> PracticeResultOut:
    """Завершить попытку: нужен ответ на каждый вопрос, который ещё есть в банке."""
    if attempt.status == "finished":
        return _result(attempt, answers)
    items = await _public_items(db, attempt.item_ids)
    if any(item_id in items and item_id not in answers for item_id in attempt.item_ids):
        raise incomplete()
    rows = [answers[item_id] for item_id in attempt.item_ids if item_id in answers]
    if not rows:
        raise incomplete()
    attempt.status = "finished"
    attempt.finished_at = now
    attempt.correct = sum(1 for row in rows if row.is_correct)
    attempt.total = len(rows)
    await db.flush()
    return _result(attempt, answers)


async def finish(
    db: AsyncSession, user_id: uuid.UUID, attempt_id: uuid.UUID, now: datetime
) -> PracticeResultOut:
    """Завершить тест. Повторное завершение возвращает тот же итог."""
    attempt = await _owned(db, user_id, attempt_id, lock=True)
    return await _close(db, attempt, await _answers(db, attempt.id), now)


async def get_result(
    db: AsyncSession, user_id: uuid.UUID, attempt_id: uuid.UUID
) -> PracticeResultOut:
    attempt = await _owned(db, user_id, attempt_id, lock=False)
    return _result(attempt, await _answers(db, attempt.id))


# --- внутренний API для модуля learning ---------------------------------------------------


class _LearningOut(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class LearningOption(_LearningOut):
    id: str = Field(description="Буква варианта")
    text: str = Field(description="Текст варианта")


class LearningQuestion(_LearningOut):
    id: str = Field(description="id вопроса (задание банка)")
    prompt: str = Field(description="Условие одной строкой")
    options: list[LearningOption] = Field(description="Варианты, верный не помечен")


class LearningPracticeSet(_LearningOut):
    """Элемент `practice` в `LearningOverview` фронтенда."""

    id: str = Field(description="id набора: его присылают как `itemId` при завершении")
    subject_id: str = Field(description="Предмет фронтенда: math, analogies, reading, grammar")
    title: str = Field(description="Название")
    minutes: int = Field(description="Сколько минут")
    questions: list[LearningQuestion] = Field(description="Вопросы открытой попытки")


async def overview_sets(db: AsyncSession, user_id: uuid.UUID) -> list[LearningPracticeSet]:
    """Наборы основного ОРТ для `GET /learning`. Попытки не создаются (пишется только запись
    показанных вопросов, `_remember_shown`).

    Есть открытая попытка (начата на странице практики или прошлым ответом) — её вопросы. Нет —
    вопросы следующей попытки: выбор детерминирован (зерно = ученик + набор + номер), поэтому
    `complete_set` создаст попытку ровно с ними. Ревью 12.11: раньше открытие сводки начинало
    тест по каждому набору, и незавершённые попытки копились у каждого, кто зашёл на главную.

    Набор по тексту сюда не попадает: в формате `practice` фронтенда нет места для текста, а
    вопросы без него бессмысленны. Его проходят через `/practice` (снимок + `passages`).
    """
    counts, marker = await _section_counts_marked(db)
    shown = [
        practice_set
        for practice_set in SETS
        if practice_set.group == "main"
        and not practice_set.by_passage
        and _available(practice_set, counts) > 0
    ]
    if not shown:
        return []
    # Открытые попытки и номера прошлых — двумя запросами на все наборы, а не по два на набор.
    shown_ids = [practice_set.id for practice_set in shown]
    active = {
        row.set_id: row
        for row in await db.scalars(
            select(PracticeAttempt).where(
                PracticeAttempt.user_id == user_id,
                PracticeAttempt.set_id.in_(shown_ids),
                PracticeAttempt.status == "active",
            )
        )
    }
    last_numbers: dict[str, int | None] = {}
    if len(active) < len(shown):
        rows = await db.execute(
            select(PracticeAttempt.set_id, func.max(PracticeAttempt.number))
            .where(
                PracticeAttempt.user_id == user_id,
                PracticeAttempt.set_id.in_([sid for sid in shown_ids if sid not in active]),
            )
            .group_by(PracticeAttempt.set_id)
        )
        last_numbers = {set_id: number for set_id, number in rows.all()}
    chosen: dict[str, list[str]] = {}
    thetas = await thetas_for(db, user_id) if len(active) < len(shown) else None
    previews: dict[str, tuple[int, list[str]]] = {}
    for practice_set in shown:
        attempt = active.get(practice_set.id)
        if attempt is not None:
            chosen[practice_set.id] = list(attempt.item_ids)
        else:
            number = (last_numbers.get(practice_set.id) or 0) + 1
            seed = seed_for(user_id, practice_set.id, number)
            chosen[practice_set.id] = await _picked(
                db, practice_set, seed, counts, marker, thetas=thetas
            )
            if chosen[practice_set.id]:
                previews[practice_set.id] = (number, chosen[practice_set.id])
    # Запомнить показанное: если до отправки уровень сдвинется, ответы на эти вопросы всё
    # равно примутся (complete_set, _shown_matches).
    await _remember_shown(db, user_id, previews)
    wanted = list(dict.fromkeys(item_id for ids in chosen.values() for item_id in ids))
    items: dict[str, PublicItemOut] = {}
    for start in range(0, len(wanted), bank.MAX_IDS):
        items.update(await _public_items(db, wanted[start : start + bank.MAX_IDS]))
    out: list[LearningPracticeSet] = []
    for practice_set in shown:
        item_ids = chosen[practice_set.id]
        present = [items[item_id] for item_id in item_ids if item_id in items]
        if not present:
            continue
        out.append(
            LearningPracticeSet(
                id=practice_set.id,
                subject_id=practice_set.subject_id,
                title=practice_set.title,
                minutes=practice_set.minutes,
                questions=[
                    LearningQuestion(
                        id=item.id,
                        prompt=prompt_of(item),
                        options=[
                            LearningOption(id=option.id, text=option.text)
                            for option in item.options
                        ],
                    )
                    for item in present
                ],
            )
        )
    return out


@dataclass(frozen=True)
class Completion:
    """Итог для `POST /learning/activities/complete` и данные для записи завершения."""

    result: PracticeResultOut
    set_id: str
    subject_id: str
    title: str
    minutes: int
    repeated: bool


async def _last_finished(
    db: AsyncSession, user_id: uuid.UUID, set_id: str
) -> PracticeAttempt | None:
    return await db.scalar(
        select(PracticeAttempt)
        .where(
            PracticeAttempt.user_id == user_id,
            PracticeAttempt.set_id == set_id,
            PracticeAttempt.status == "finished",
        )
        .order_by(PracticeAttempt.number.desc())
        .limit(1)
    )


async def complete_set(
    db: AsyncSession,
    user_id: uuid.UUID,
    set_id: str,
    answers: dict[str, str],
    now: datetime,
) -> Completion:
    """Ответы на все вопросы открытой попытки разом, завершение, итог.

    Уже отвеченные вопросы (например, через `POST /practice/attempts/{id}/answers`) сохраняют
    первый ответ: он окончательный. Нужен ответ на каждый вопрос попытки, иначе 422
    `practice_invalid_answer`. Нет открытой попытки:
    - ответы те же (вопросы и буквы), что в последней завершённой, — тот же итог
      (`repeated=True`), ничего не пишется (двойной клик);
    - ответы на вопросы следующей попытки (их показала сводка) — попытка создаётся сейчас:
      ученик начал тест, когда ответил.
    """
    practice_set = get_set(set_id)
    if practice_set is None:
        raise set_not_found()
    attempt = await _active(db, user_id, set_id, lock=True)
    if attempt is None:
        repeated = await _repeated(db, user_id, practice_set, answers)
        if repeated is not None:
            return repeated
        number, upcoming = await _next_items(
            db, user_id, practice_set, await _section_counts_marked(db)
        )
        shown = await _shown_matches(
            db, user_id, practice_set, number=number, upcoming=upcoming, answers=answers
        )
        if shown is None:
            raise invalid_answer()  # проверка до записи: неверный ответ не начинает тест
        created, _ = await _ensure_active(db, user_id, practice_set, now, shown=shown)
        attempt = await _active(db, user_id, created.set_id, lock=True)
    if attempt is not None:
        stored = await _answers(db, attempt.id)
        items = await _public_items(db, attempt.item_ids)
        present = {item_id for item_id in attempt.item_ids if item_id in items}
        if present <= set(answers) <= set(attempt.item_ids):
            # Все варианты проверяются до первой записи: неверный ответ не оставляет половину.
            for item_id in present - set(stored):
                if answers[item_id] not in {option.id for option in items[item_id].options}:
                    raise invalid_answer()
            # Уровни разделов — заранее и по порядку имени раздела: каждый ответ ниже блокирует
            # свой раздел, а в другом порядке две транзакции ученика могли бы ждать друг друга.
            await difficulty.lock_for_items(
                db, user_id, [i for i in attempt.item_ids if i in answers and i not in stored]
            )
            for item_id in attempt.item_ids:
                if item_id in answers and item_id not in stored:
                    stored[item_id] = await _record(db, attempt, item_id, answers[item_id], now)
            result = await _close(db, attempt, stored, now)
            return Completion(
                result=result,
                set_id=set_id,
                subject_id=practice_set.subject_id,
                title=practice_set.title,
                minutes=practice_set.minutes,
                repeated=False,
            )
    raise invalid_answer()


PREVIEW_KEEP = 5  # сколько последних показанных наборов следующей попытки помнить


async def _remember_shown(
    db: AsyncSession, user_id: uuid.UUID, shown: Mapping[str, tuple[int, list[str]]]
) -> None:
    """Запомнить вопросы следующей попытки, показанные сводкой: {набор: (номер, вопросы)}.

    Пишется, только если такого набора для этого номера ещё нет (обычно сводка показывает те
    же вопросы, что в прошлый раз, и записи нет)."""
    if not shown:
        return
    rows = {
        row.set_id: row
        for row in await db.scalars(
            select(PracticePreview).where(
                PracticePreview.user_id == user_id, PracticePreview.set_id.in_(list(shown))
            )
        )
    }
    for set_id, (number, item_ids) in shown.items():
        row = rows.get(set_id)
        if row is not None and row.number == number and item_ids in row.shown:
            continue
        kept = row.shown if row is not None and row.number == number else []
        values = [*kept, item_ids][-PREVIEW_KEEP:]
        _ = await db.execute(
            insert(PracticePreview)
            .values(user_id=user_id, set_id=set_id, number=number, shown=values)
            .on_conflict_do_update(
                index_elements=[PracticePreview.user_id, PracticePreview.set_id],
                set_={"number": number, "shown": values, "updated_at": func.now()},
            )
        )


async def _shown_matches(  # noqa: PLR0913 - ученик, набор, номер, выбор и ответы
    db: AsyncSession,
    user_id: uuid.UUID,
    practice_set: PracticeSet,
    *,
    number: int,
    upcoming: Sequence[str],
    answers: dict[str, str],
) -> list[str] | None:
    """Вопросы для новой попытки из ответов на сводку или None (ответы не подходят).

    Подходит выбор следующей попытки по текущему уровню или один из наборов, которые сводка
    показала для этого номера попытки (`practice_preview`): между показом и отправкой уровень
    раздела мог сдвинуться (занятие, задание плана, другая вкладка), и выбор с текущим уровнем
    уже другой (ревью 21.11: ответы терялись с 422). Ответы не на показанные вопросы — нет."""
    candidates: list[list[str]] = [list(upcoming)] if upcoming else []
    preview = await db.scalar(
        select(PracticePreview).where(
            PracticePreview.user_id == user_id, PracticePreview.set_id == practice_set.id
        )
    )
    if preview is not None and preview.number == number:
        candidates += [list(ids) for ids in reversed(preview.shown)]
    for candidate in candidates:
        if set(answers) != set(candidate):
            continue
        items = await _public_items(db, candidate)
        if all(
            item_id in items
            and answers[item_id] in {option.id for option in items[item_id].options}
            for item_id in candidate
        ):
            return candidate
        return None
    return None


async def _repeated(
    db: AsyncSession, user_id: uuid.UUID, practice_set: PracticeSet, answers: dict[str, str]
) -> Completion | None:
    """Итог последней завершённой попытки, если присланы ровно её ответы (вопросы и буквы)."""
    last = await _last_finished(db, user_id, practice_set.id)
    if last is None:
        return None
    stored = await _answers(db, last.id)
    if answers != {item_id: row.option_id for item_id, row in stored.items()}:
        return None
    return Completion(
        result=_result(last, stored),
        set_id=practice_set.id,
        subject_id=practice_set.subject_id,
        title=practice_set.title,
        minutes=practice_set.minutes,
        repeated=True,
    )


@dataclass(frozen=True)
class HistoryEntry:
    attempt_id: uuid.UUID
    set_id: str
    subject_id: str
    title: str
    group: str
    correct: int
    total: int
    minutes: int
    finished_at: datetime


async def history(
    db: AsyncSession, user_id: uuid.UUID, limit: int = HISTORY_LIMIT
) -> list[HistoryEntry]:
    """Завершённые попытки ученика, новые сверху. Набор, убранный из каталога, пропускается."""
    rows = await db.scalars(
        select(PracticeAttempt)
        .where(PracticeAttempt.user_id == user_id, PracticeAttempt.status == "finished")
        .order_by(PracticeAttempt.finished_at.desc())
        .limit(limit)
    )
    out: list[HistoryEntry] = []
    for row in rows:
        practice_set = get_set(row.set_id)
        if practice_set is None or row.finished_at is None:
            continue
        out.append(
            HistoryEntry(
                attempt_id=row.id,
                set_id=row.set_id,
                subject_id=practice_set.subject_id,
                title=practice_set.title,
                group=practice_set.group,
                correct=row.correct or 0,
                total=row.total or 0,
                minutes=practice_set.minutes,
                finished_at=row.finished_at,
            )
        )
    return out


@dataclass(frozen=True)
class AttemptTimes:
    """Отметки времени попытки с ответами: из них модуль learning считает реальные минуты."""

    attempt_id: uuid.UUID
    set_id: str
    minutes: int
    started_at: datetime
    finished_at: datetime | None
    answered: list[datetime]


async def activity_revision(db: AsyncSession, user_id: uuid.UUID) -> tuple[object, ...]:
    attempts = select(func.count(PracticeAttempt.id), func.max(PracticeAttempt.finished_at)).where(
        PracticeAttempt.user_id == user_id
    )
    answers = (
        select(func.count(PracticeAnswer.item_id), func.max(PracticeAnswer.answered_at))
        .join(PracticeAttempt, PracticeAnswer.attempt_id == PracticeAttempt.id)
        .where(PracticeAttempt.user_id == user_id)
    )
    attempt_revision = (await db.execute(attempts)).one()
    answer_revision = (await db.execute(answers)).one()
    return (*attempt_revision, *answer_revision)


async def attempt_times(db: AsyncSession, user_id: uuid.UUID) -> list[AttemptTimes]:
    """Попытки ученика, где есть хотя бы один ответ (открытые тоже: ответ — это занятие).

    Попытка без ответов (открыл и ушёл) сюда не попадает: времени занятий у неё нет.
    """
    rows = await db.execute(
        select(
            PracticeAttempt.id,
            PracticeAttempt.set_id,
            PracticeAttempt.started_at,
            PracticeAttempt.finished_at,
            PracticeAnswer.answered_at,
        )
        .join(PracticeAnswer, PracticeAnswer.attempt_id == PracticeAttempt.id)
        .where(PracticeAttempt.user_id == user_id)
        .order_by(PracticeAttempt.id, PracticeAnswer.answered_at)
    )
    out: dict[uuid.UUID, AttemptTimes] = {}
    for attempt_id, set_id, started_at, finished_at, answered_at in rows:
        entry = out.get(attempt_id)
        if entry is None:
            practice_set = get_set(set_id)
            if practice_set is None:  # pragma: no cover — набор убрали из каталога
                continue
            entry = AttemptTimes(
                attempt_id=attempt_id,
                set_id=set_id,
                minutes=practice_set.minutes,
                started_at=started_at,
                finished_at=finished_at,
                answered=[],
            )
            out[attempt_id] = entry
        entry.answered.append(answered_at)
    return list(out.values())


@dataclass(frozen=True)
class AnsweredItem:
    """Ответ практики: задание банка, верно ли, когда. Ответ в попытке один и окончательный."""

    item_id: str
    correct: bool
    answered_at: datetime


async def answered_items(db: AsyncSession, user_id: uuid.UUID) -> list[AnsweredItem]:
    """Все ответы ученика в практике по времени (для оценки навыков, модуль knowledge)."""
    rows = await db.execute(
        select(PracticeAnswer.item_id, PracticeAnswer.is_correct, PracticeAnswer.answered_at)
        .join(PracticeAttempt, PracticeAttempt.id == PracticeAnswer.attempt_id)
        .where(PracticeAttempt.user_id == user_id)
        .order_by(PracticeAnswer.answered_at, PracticeAnswer.item_id)
    )
    return [AnsweredItem(item_id, correct, at) for item_id, correct, at in rows]
