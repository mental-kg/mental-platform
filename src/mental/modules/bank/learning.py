"""Ссылки учебной программы на задания банка."""

from collections.abc import Collection
from dataclasses import dataclass
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import and_, func, or_, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql.elements import ColumnElement

from mental.db.tx import set_statement_timeout
from mental.modules.bank.models import BankItem, BankPassage, BankTemplate
from mental.modules.bank.service import STATEMENT_TIMEOUT

type LinkKey = tuple[str, str | None, str | None]


class BankLink(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    section: str = Field(min_length=1, max_length=32)
    template_id: str | None = Field(default=None, min_length=1, max_length=64)
    skill: str | None = Field(default=None, min_length=1, max_length=64)

    def __hash__(self) -> int:
        return hash(self.key)

    @property
    def key(self) -> LinkKey:
        return self.section, self.template_id, self.skill

    @model_validator(mode="after")
    def check_selector(self) -> Self:
        if self.section == "reading":
            if self.skill is None or self.template_id is not None:
                raise ValueError("В reading нужна ссылка на skill")
        elif self.template_id is None or self.skill is not None:
            raise ValueError("Для ссылки на задание нужен template_id")
        return self


async def reference_counts(db: AsyncSession, links: Collection[BankLink]) -> dict[BankLink, int]:
    """Число verified у известных ссылок. Шаблон без заданий даёт 0."""
    await set_statement_timeout(db, STATEMENT_TIMEOUT)
    templates = {
        (link.section, link.template_id): link for link in links if link.template_id is not None
    }
    skills = {link.skill for link in links if link.skill is not None}
    counts: dict[BankLink, int] = {}
    if templates:
        verified = (
            select(BankItem.template_id, BankItem.section, func.count().label("item_count"))
            .where(BankItem.status == "verified", BankItem.template_id.is_not(None))
            .group_by(BankItem.template_id, BankItem.section)
            .subquery()
        )
        rows = await db.execute(
            select(BankTemplate.section, BankTemplate.code, func.coalesce(verified.c.item_count, 0))
            .outerjoin(
                verified,
                and_(
                    verified.c.template_id == BankTemplate.id,
                    verified.c.section == BankTemplate.section,
                ),
            )
            .where(BankTemplate.code.in_({code for _, code in templates}))
        )
        counts.update(
            (link, n) for section, code, n in rows if (link := templates.get((section, code)))
        )
    if skills:
        skill = BankItem.params["skill"].astext
        rows = await db.execute(
            select(skill, func.count(BankItem.id))
            .where(BankItem.section == "reading", BankItem.status == "verified", skill.in_(skills))
            .group_by(skill)
        )
        counts.update((BankLink(section="reading", skill=key), n) for key, n in rows)
    return counts


async def template_topics(
    db: AsyncSession, links: Collection[BankLink]
) -> dict[BankLink, set[str]]:
    """Verified bank topics for program template links."""
    wanted: dict[tuple[str, str], BankLink] = {}
    for link in links:
        if link.template_id is not None:
            wanted[(link.section, link.template_id)] = link
    if not wanted:
        return {}
    await set_statement_timeout(db, STATEMENT_TIMEOUT)
    rows = await db.execute(
        select(BankTemplate.section, BankTemplate.code, BankItem.topic)
        .join(BankItem, BankItem.template_id == BankTemplate.id)
        .where(
            BankItem.status == "verified",
            tuple_(BankTemplate.section, BankTemplate.code).in_(set(wanted)),
        )
        .distinct()
    )
    topics: dict[BankLink, set[str]] = {}
    for section, template_id, topic in rows:
        if link := wanted.get((section, template_id)):
            topics.setdefault(link, set()).add(topic)
    return topics


@dataclass(frozen=True)
class LearningItem:
    id: str
    section: str
    template_id: str | None
    skill: str | None
    topic: str
    difficulty: int
    passage_id: str | None
    passage_kind: str | None
    passage_words: int | None

    @property
    def key(self) -> LinkKey:
        return self.section, self.template_id, self.skill

    def matches(self, link: BankLink) -> bool:
        return self.section == link.section and (
            self.template_id == link.template_id if link.template_id else self.skill == link.skill
        )

    def reference(self) -> BankLink | None:
        if self.section == "reading":
            return BankLink(section=self.section, skill=self.skill) if self.skill else None
        if self.template_id is not None:
            return BankLink(section=self.section, template_id=self.template_id)
        return None


async def learning_items(
    db: AsyncSession,
    links: Collection[BankLink] = (),
    *,
    sections: Collection[str] = (),
    item_ids: Collection[str] = (),
    topics: Collection[tuple[str, str]] = (),
) -> list[LearningItem]:
    """Метаданные заданий для подбора. Содержимое и ключи здесь не читаются."""
    skill = BankItem.params["skill"].astext
    templates = {(link.section, link.template_id) for link in links if link.template_id is not None}
    skills = {link.skill for link in links if link.skill is not None}
    filters: list[ColumnElement[bool]] = []
    if templates:
        filters.append(tuple_(BankItem.section, BankTemplate.code).in_(templates))
    if skills:
        filters.append(and_(BankItem.section == "reading", skill.in_(skills)))
    if sections:
        filters.append(BankItem.section.in_(sections))
    if item_ids:
        filters.append(BankItem.id.in_(item_ids))
    if topics:
        filters.append(tuple_(BankItem.section, BankItem.topic).in_(topics))
    if not filters:
        return []
    await set_statement_timeout(db, STATEMENT_TIMEOUT)
    rows = await db.execute(
        select(
            BankItem.id,
            BankItem.section,
            BankTemplate.code,
            skill,
            BankItem.topic,
            BankItem.difficulty,
            BankItem.passage_id,
            BankPassage.kind,
            BankPassage.words,
        )
        .outerjoin(BankTemplate, BankItem.template_id == BankTemplate.id)
        .outerjoin(BankPassage, BankItem.passage_id == BankPassage.id)
        .where(or_(*filters), BankItem.status == "verified")
    )
    return [LearningItem(*row) for row in rows]


async def option_mistakes(
    db: AsyncSession,
    item_ids: Collection[str],
) -> dict[tuple[str, str], str]:
    await set_statement_timeout(db, STATEMENT_TIMEOUT)
    rows = await db.execute(select(BankItem.id, BankItem.options).where(BankItem.id.in_(item_ids)))
    return {
        (item_id, option["id"]): code
        for item_id, options in rows
        for option in options
        if (code := option.get("mistake"))
    }
