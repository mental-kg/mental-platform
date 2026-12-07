"""Среда выполнения модуля: шифрование, политика, отправка кодов (телефон, почта), часы, cookie.

Собирается из настроек один раз на приложение. Тесты подставляют свою (фейковые часы,
заглушка отправки), поэтому логика сроков проверяется без ожидания.
"""

import logging
from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

# Часы — core/clock.py; Clock и utc_now остаются доступны отсюда для старых импортов.
from mental.core.clock import Clock, utc_now
from mental.core.security.field_crypto import FieldCrypto, build_crypto
from mental.core.settings import Settings
from mental.modules.accounts.policy import AccountsPolicy
from mental.modules.accounts.senders import (
    CodeSender,
    ConsoleCodeSender,
    ConsoleEmailSender,
    EmailCodeSender,
    ResendEmailSender,
    UnconfiguredCodeSender,
    UnconfiguredEmailSender,
)

__all__ = ["SESSION_COOKIE", "Clock", "Runtime", "build_email_sender", "build_runtime", "utc_now"]

SESSION_COOKIE = "mental_session"


@dataclass(frozen=True, slots=True)
class Runtime:
    crypto: FieldCrypto
    policy: AccountsPolicy
    sender: CodeSender
    clock: Clock
    cookie_secure: bool
    cookie_samesite: Literal["lax", "strict"]
    password_min_length: int
    # False — временный режим без кодов (см. Settings.phone_verification_required).
    phone_verification_required: bool = True
    # Отправка кодов на почту. По умолчанию отказывает: настоящий отправитель задаётся явно.
    email_sender: EmailCodeSender = field(default_factory=UnconfiguredEmailSender)
    # Для почты то же, что phone_verification_required для телефона.
    email_verification_required: bool = True
    # False: ребёнок до 14 лет регистрируется как все (см. Settings.parent_consent_required).
    parent_consent_required: bool = True
    # Источники браузера, которым разрешены небезопасные запросы с cookie (как в CORS).
    allowed_origins: tuple[str, ...] = ()
    # True: старт гостя без consent_version отклоняется (по умолчанию выключено).
    guest_consent_required: bool = False
    # True: открыта практика по текстам (Settings.practice_reading_enabled).
    practice_reading_enabled: bool = True

    @property
    def cookie_name(self) -> str:
        # Префикс __Host- требует Secure, Path=/ и отсутствия Domain.
        return f"__Host-{SESSION_COOKIE}" if self.cookie_secure else SESSION_COOKIE

    def now(self) -> datetime:
        return self.clock()


def build_email_sender(settings: Settings, policy: AccountsPolicy) -> EmailCodeSender:
    """local — консоль; иначе есть ключ Resend — Resend; нет ключа — отказ (fail closed)."""
    if settings.app_env == "local":
        return ConsoleEmailSender()
    if settings.resend_api_key is not None:
        return ResendEmailSender(
            api_key=settings.resend_api_key,
            sender=settings.email_from,
            ttl_seconds=policy.code_ttl_seconds,
        )
    return UnconfiguredEmailSender()


def build_runtime(settings: Settings) -> Runtime:
    # Консоль только для разработки. В test и в продакшне без провайдера коды не печатаются:
    # отправка даёт 503 (fail closed).
    sender: CodeSender = (
        ConsoleCodeSender() if settings.app_env == "local" else UnconfiguredCodeSender()
    )
    if not settings.phone_verification_required:
        logging.getLogger("mental.accounts").warning("phone_verification_disabled")
    if not settings.email_verification_required:
        logging.getLogger("mental.accounts").warning("email_verification_disabled")
    policy = AccountsPolicy(
        guest_per_address=(settings.guest_start_limit_per_hour, 3600),
        register_per_address=(settings.register_limit_per_hour, 3600),
    )
    return Runtime(
        crypto=build_crypto(settings),
        policy=policy,
        sender=sender,
        email_sender=build_email_sender(settings, policy),
        email_verification_required=settings.email_verification_required,
        clock=utc_now,
        cookie_secure=settings.cookie_secure,
        cookie_samesite=settings.cookie_samesite,
        password_min_length=settings.password_min_length,
        phone_verification_required=settings.phone_verification_required,
        parent_consent_required=settings.parent_consent_required,
        allowed_origins=tuple(settings.cors_origins),
        guest_consent_required=settings.guest_consent_required,
        practice_reading_enabled=settings.practice_reading_enabled,
    )
