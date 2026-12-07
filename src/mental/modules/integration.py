"""Связки между модулями, которые нельзя положить ни в один из них.

Модуль-источник события (accounts, learning_goals) ничего не знает о подписчиках и вызывает
список `core.hooks.Hooks`. Подписчиков подключает одна функция `wire_modules()`: её вызывают
`create_app` (приложение), `python -m mental.maintenance` (обслуживание) и воркер. При импорте
модулей ничего не подключается, поэтому процесс, забывший вызвать `wire_modules()`, легко
найти по тесту `tests/modules/test_wiring.py`, а не по жалобе ученика.

Что подключается:
- перенос данных гостя при регистрации и входе: попытки пробника (exam), заявки пробника (trial);
- только при регистрации: этап «зарегистрировался» у заявки пробника (trial), пробный
  период подписки (subscriptions);
- условие доступа к занятиям: подписка (subscriptions);
- обезличивание аккаунта: пробник, заявки пробника (trial), жалобы (commerce), сохранённые
  (saved), настройки (preferences), обращения поддержки и привязка Telegram (support) и событие
  «аккаунт удалён» для CRM (subscriptions_crm).
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from mental.modules.accounts.consultation import (
    anonymize_consultation,
    attempt_checks,
    consultation_preferences,
    registered_consultations,
    transfer_consultation,
)
from mental.modules.accounts.deletion import (
    register_anonymize_handler,
    register_phone_anonymize_handler,
)
from mental.modules.accounts.deps import study_access_checks
from mental.modules.accounts.guest import guest_transfers
from mental.modules.accounts.registration import user_registrations
from mental.modules.accounts.rules import local_today
from mental.modules.commerce.service import anonymize_user_data
from mental.modules.exam.anonymize import anonymize_exam_data
from mental.modules.exam.learning import completed_attempts
from mental.modules.exam.queries import check_consultation_attempt
from mental.modules.exam.transfer import register_guest_transfer as register_exam_transfer
from mental.modules.learning_goals.schemas import GoalsIn
from mental.modules.learning_goals.service import lock_goals, replace_goals
from mental.modules.mastery import mock as learning_mock
from mental.modules.mastery.service import anonymize as anonymize_mastery
from mental.modules.plan import service as daily_plan
from mental.modules.preferences.service import anonymize_settings
from mental.modules.progress.service import anonymize as anonymize_progress
from mental.modules.rewards import service as study_rewards
from mental.modules.saved.service import anonymize_saved
from mental.modules.sessions.events import completed_steps
from mental.modules.sessions.service import anonymize as anonymize_learning_sessions
from mental.modules.sessions.transfer import transfer as transfer_learning
from mental.modules.subscriptions.access import check_study_access
from mental.modules.subscriptions.service import grant_trial_on_registration
from mental.modules.subscriptions_crm.sync import enqueue_anonymized
from mental.modules.support.service import anonymize_user_support
from mental.modules.trial.anonymize import anonymize_trial_by_phone, anonymize_trial_data
from mental.modules.trial.transfer import register_guest_transfer as register_trial_transfer


async def _anonymize_commerce(db: AsyncSession, user_id: uuid.UUID) -> None:
    _ = await anonymize_user_data(db, user_id=user_id)


def register_anonymization_handlers() -> None:
    """Подключает обработчики обезличивания (повторный вызов безопасен)."""
    register_anonymize_handler(anonymize_consultation)
    register_anonymize_handler(anonymize_exam_data)
    register_anonymize_handler(_anonymize_commerce)
    register_anonymize_handler(anonymize_trial_data)
    register_anonymize_handler(anonymize_saved)
    register_anonymize_handler(anonymize_settings)
    register_anonymize_handler(anonymize_mastery)
    register_anonymize_handler(anonymize_progress)
    register_anonymize_handler(anonymize_learning_sessions)
    register_anonymize_handler(learning_mock.anonymize)
    register_anonymize_handler(daily_plan.anonymize)
    register_anonymize_handler(study_rewards.anonymize)
    register_anonymize_handler(anonymize_user_support)
    # CRM снимет связь ученика с контактом (событие student.anonymized).
    register_anonymize_handler(enqueue_anonymized)
    register_phone_anonymize_handler(anonymize_trial_by_phone)


def wire_modules() -> None:
    """Подключает всех подписчиков событий между модулями. Повторный вызов ничего не меняет."""
    # Порядок переноса гостя прежний: пробник, затем заявки пробника.
    attempt_checks.add(check_consultation_attempt)
    registered_consultations.add(_consultation_goals)
    register_exam_transfer()
    register_trial_transfer()
    guest_transfers.add(transfer_consultation)
    guest_transfers.add(transfer_learning)
    completed_attempts.add(learning_mock.enqueue)
    completed_steps.add(daily_plan.on_step)
    completed_steps.add(study_rewards.on_step)
    daily_plan.plan_completed.add(study_rewards.on_plan_completed)
    user_registrations.add(grant_trial_on_registration)
    study_access_checks.add(check_study_access)
    register_anonymization_handlers()


async def _consultation_goals(
    db: AsyncSession, consultation_id: uuid.UUID, user_id: uuid.UUID
) -> None:
    preferences = await consultation_preferences(db, consultation_id, user_id)
    if preferences is None:
        return
    before = await lock_goals(db, user_id)
    if before.revision != 0:
        return
    target, target_range, minutes = preferences
    _ = await replace_goals(
        db,
        user_id,
        GoalsIn(
            revision=0,
            mainTargetScore=target,
            mainTargetScoreRange=target_range,
            subjectTargets={},
            examDate=None,
            dailyMinutes=minutes,
        ),
        local_today(datetime.now(UTC)),
    )
