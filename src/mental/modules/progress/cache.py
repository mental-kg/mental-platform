"""Кэш сводки. Версия берётся из БД, поэтому другой процесс тоже увидит новые ответы."""

from collections import OrderedDict
from dataclasses import dataclass
from datetime import date
from time import monotonic
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from mental.modules.exam import queries as exam_queries
from mental.modules.learning import records as learning_records
from mental.modules.mastery import queries as mastery_queries
from mental.modules.practice import service as practice_service
from mental.modules.progress import config
from mental.modules.progress.schemas import OverviewOut
from mental.modules.rewards import service as rewards_service
from mental.modules.sessions import queries as session_queries

Revision = tuple[object, ...]
MAX_ENTRIES = 256


@dataclass(frozen=True, slots=True)
class CacheKey:
    day: date
    goal_revision: int
    data: Revision


@dataclass(frozen=True, slots=True)
class Entry:
    key: CacheKey
    expires: float
    value: OverviewOut


_entries: OrderedDict[UUID, Entry] = OrderedDict()


async def revision(db: AsyncSession, user_id: UUID) -> Revision:
    return (
        await exam_queries.activity_revision(db, user_id),
        await learning_records.activity_revision(db, user_id),
        await mastery_queries.activity_revision(db, user_id),
        await practice_service.activity_revision(db, user_id),
        await rewards_service.activity_revision(db, user_id),
        await session_queries.activity_revision(db, user_id),
    )


def get(user_id: UUID, key: CacheKey) -> OverviewOut | None:
    record = _entries.get(user_id)
    if record is None:
        return None
    if record.expires <= monotonic() or record.key != key:
        del _entries[user_id]
        return None
    _entries.move_to_end(user_id)
    return record.value


def save(user_id: UUID, key: CacheKey, value: OverviewOut) -> None:
    _entries[user_id] = Entry(key, monotonic() + config.CACHE_TTL_SECONDS, value)
    _entries.move_to_end(user_id)
    if len(_entries) > MAX_ENTRIES:
        _entries.popitem(last=False)


def evict(user_id: UUID) -> None:
    _entries.pop(user_id, None)
