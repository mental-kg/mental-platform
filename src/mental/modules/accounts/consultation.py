"""Consultation persistence and ownership, in the registration transaction."""

import uuid
from dataclasses import dataclass

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from mental.core.errors import AppError
from mental.core.hooks import Hooks
from mental.db.tx import bounded_locks
from mental.modules.accounts import rules
from mental.modules.accounts.consents import find_consent_version
from mental.modules.accounts.consultation_schemas import (
    ConsultationAnswers,
    ConsultationIn,
    ConsultationOut,
)
from mental.modules.accounts.deps import Ctx
from mental.modules.accounts.models import AccountConsultation, AccountGuest, AccountUser
from mental.modules.accounts.owner import OwnerRef

_CONTEXT = "accounts_consultation.payload"
# Cross-module checks are connected centrally, without imports of exam tables.
attempt_checks = Hooks[AsyncSession, OwnerRef, uuid.UUID]()
registered_consultations = Hooks[AsyncSession, uuid.UUID, uuid.UUID]()


def unavailable() -> AppError:
    return AppError("consultation_not_found", "Пройдите консультацию ещё раз", 404)


async def lock_guest(db: AsyncSession, guest_id: uuid.UUID) -> None:
    async with bounded_locks(db):
        guest = await db.scalar(
            select(AccountGuest).where(AccountGuest.id == guest_id).with_for_update()
        )
    if guest is None or guest.attached_user_id is not None:
        raise unavailable()


def to_out(ctx: Ctx, row: AccountConsultation) -> ConsultationOut:
    body = ConsultationIn.model_validate_json(
        ctx.runtime.crypto.open(row.payload_enc, context=_CONTEXT)
    )
    return ConsultationOut(
        id=row.id, answers=body.answers, selection=body.selection, attempt_id=body.attempt_id
    )


async def read_consultation(ctx: Ctx, owner: OwnerRef) -> ConsultationOut | None:
    if owner.kind == "user":
        user = await ctx.db.get(AccountUser, owner.id)
        if user is None or user.status in {"deletion_requested", "anonymized"}:
            raise unavailable()
        condition = AccountConsultation.user_id == owner.id
    else:
        await lock_guest(ctx.db, owner.id)
        condition = AccountConsultation.guest_id == owner.id
    row = await ctx.db.scalar(
        select(AccountConsultation)
        .where(condition)
        .order_by(AccountConsultation.updated_at.desc())
        .limit(1)
    )
    return to_out(ctx, row) if row is not None else None


async def save_consultation(ctx: Ctx, owner: OwnerRef, body: ConsultationIn) -> ConsultationOut:
    if owner.kind != "guest":
        raise AppError("already_registered", "Аккаунт уже создан. Перейдите к обучению", 409)
    await lock_guest(ctx.db, owner.id)
    consent = await find_consent_version(
        ctx.db, body.consent_version, rules.local_today(ctx.runtime.now())
    )
    if consent is None:
        raise AppError("consent_version_unknown", "Версия согласия не действует", 422)
    if body.attempt_id is not None:
        await attempt_checks.run(ctx.db, owner, body.attempt_id)
    row = await ctx.db.scalar(
        select(AccountConsultation).where(AccountConsultation.guest_id == owner.id)
    )
    if row is None:
        row = AccountConsultation(guest_id=owner.id)
        ctx.db.add(row)
    row.payload_enc = ctx.runtime.crypto.seal(body.model_dump_json(by_alias=True), context=_CONTEXT)
    row.consent_version_id = consent.id
    row.main_target_score = {"110": 110, "130_150": 150, "150_180": 180, "180_plus": 180}.get(
        body.answers.target_score
    )
    row.main_target_score_range = (
        body.answers.target_score if body.answers.target_score != "unknown" else None
    )
    row.daily_minutes = body.answers.daily_minutes
    await ctx.db.flush()
    return to_out(ctx, row)


@dataclass(frozen=True, slots=True)
class RegistrationProfile:
    name: str
    grade: int
    goal: str
    subjects: tuple[str, ...]


def profile_from_answers(answers: ConsultationAnswers) -> RegistrationProfile:
    subject_map = {"history": "history_kg", "kyrgyz_lit": "literature", "russian_lit": "literature"}
    subjects = ["math", "kyrgyz_language" if answers.test_language == "ky" else "russian_language"]
    if isinstance(answers.subject_tests, list):
        subjects.extend(subject_map.get(s, s) for s in answers.subject_tests)
    goal = {
        "grant": "Поступить на грант",
        "contract": "Поступить на контракт",
        "university": "Поступить в выбранный вуз",
        "undecided": "Подготовиться к ОРТ",
    }[answers.goal]
    # Account grade is the last school grade; the full graduate answer remains in the questionnaire.
    return RegistrationProfile(
        answers.name,
        11 if answers.grade == "graduate" else answers.grade,
        goal,
        tuple(dict.fromkeys(subjects)),
    )


async def registration_profile(
    ctx: Ctx, consultation_id: uuid.UUID, guests: set[uuid.UUID]
) -> RegistrationProfile:
    row = await ctx.db.get(AccountConsultation, consultation_id)
    if row is None or row.guest_id not in guests or row.user_id is not None:
        raise unavailable()
    await lock_guest(ctx.db, row.guest_id)
    # Re-read under the owner lock: a simultaneous save cannot change the profile now.
    await ctx.db.refresh(row)
    body = to_out(ctx, row)
    if body.attempt_id is not None:
        await attempt_checks.run(ctx.db, OwnerRef(kind="guest", id=row.guest_id), body.attempt_id)
    return profile_from_answers(body.answers)


async def transfer_consultation(db: AsyncSession, guest_id: uuid.UUID, user_id: uuid.UUID) -> None:
    _ = await db.execute(
        update(AccountConsultation)
        .where(AccountConsultation.guest_id == guest_id, AccountConsultation.user_id.is_(None))
        .values(user_id=user_id)
    )


async def consultation_preferences(
    db: AsyncSession, consultation_id: uuid.UUID, user_id: uuid.UUID
) -> tuple[int | None, str | None, int] | None:
    row = await db.scalar(
        select(AccountConsultation).where(
            AccountConsultation.id == consultation_id, AccountConsultation.user_id == user_id
        )
    )
    return (
        (row.main_target_score, row.main_target_score_range, row.daily_minutes)
        if row is not None
        else None
    )


async def anonymize_consultation(db: AsyncSession, user_id: uuid.UUID) -> None:
    _ = await db.execute(delete(AccountConsultation).where(AccountConsultation.user_id == user_id))
