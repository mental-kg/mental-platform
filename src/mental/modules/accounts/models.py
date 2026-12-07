"""Таблицы модуля accounts. Префикс `accounts_`, внешних ключей на чужие модули нет.

Персональные данные (телефон, почта, имя, дата рождения, телефон родителя) хранятся только
в шифрованном виде (`*_enc`), поиск по телефону идёт по отпечатку (`*_index`).
Токены (сессии, потоки) хранятся только хешем. Коды подтверждения — только HMAC.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    Uuid,
    false,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from mental.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

ROLES = ("student", "parent", "staff")
USER_STATUSES = ("active", "pending_parent_consent", "deletion_requested", "anonymized")
FLOW_KINDS = ("register", "parent_consent", "password_reset")
FLOW_STATES = ("code_sent", "verified")
GIVEN_BY = ("self", "parent")
DELETION_STATES = ("requested", "anonymized")
AUDIT_OUTCOMES = ("ok", "denied", "failed")
ACTOR_KINDS = ("user", "guest", "system")


def _one_of(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


class AccountUser(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "accounts_user"
    __table_args__ = (
        CheckConstraint(_one_of("role", ROLES), name="role"),
        CheckConstraint(_one_of("status", USER_STATUSES), name="status"),
        CheckConstraint("grade IS NULL OR grade BETWEEN 1 AND 11", name="grade"),
    )

    phone_enc: Mapped[str | None] = mapped_column(Text)
    phone_index: Mapped[str | None] = mapped_column(String(80), unique=True)
    email_enc: Mapped[str | None] = mapped_column(Text)
    email_index: Mapped[str | None] = mapped_column(String(80), unique=True)
    name_enc: Mapped[str | None] = mapped_column(Text)
    birth_date_enc: Mapped[str | None] = mapped_column(Text)
    is_minor: Mapped[bool] = mapped_column(Boolean, server_default=false())
    role: Mapped[str] = mapped_column(String(16), server_default="student")
    status: Mapped[str] = mapped_column(String(32), server_default="active")
    # Флаг доступа к учёбе. Для детей до 14 лет включается только после согласия родителя.
    study_access: Mapped[bool] = mapped_column(Boolean, server_default=false())
    grade: Mapped[int | None] = mapped_column(SmallInteger)
    goal: Mapped[str | None] = mapped_column(String(120))
    subjects: Mapped[list[str]] = mapped_column(JSON, default=list, server_default=text("'[]'"))
    password_hash: Mapped[str | None] = mapped_column(Text)
    # True: телефон или почта подтверждены кодом при регистрации. False: аккаунт создан в режиме
    # без кодов или до появления признака (старые записи); такой контакт не считается проверенным.
    contact_verified: Mapped[bool] = mapped_column(Boolean, server_default=false())


class AccountGuest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Гость. Согласие гостя (необязательное): версия текста и момент, когда оно дано."""

    __tablename__ = "accounts_guest"
    __table_args__ = (
        CheckConstraint(
            "(consent_version_id IS NULL) = (consent_given_at IS NULL)", name="consent_pair"
        ),
    )

    attached_user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="SET NULL")
    )
    attached_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    consent_version_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_consent_version.id", ondelete="RESTRICT")
    )
    consent_given_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ConsentVersion(UUIDPrimaryKeyMixin, Base):
    """Версия текста согласия. Сам текст хранится в политике, здесь его хеш."""

    __tablename__ = "accounts_consent_version"

    version: Mapped[str] = mapped_column(String(40), unique=True)
    text_sha256: Mapped[str] = mapped_column(String(64))
    # Признак: данные хранятся за пределами КР (нужен пункт в согласии).
    stored_outside_kg: Mapped[bool] = mapped_column(Boolean)
    effective_from: Mapped[date] = mapped_column(Date)
    published_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )


class Flow(UUIDPrimaryKeyMixin, Base):
    """Незавершённый процесс: регистрация, согласие родителя, восстановление пароля.

    Клиент получает токен потока один раз; в базе лежит только его хеш.
    Код уходит либо на телефон (`phone_*`), либо на почту (`email_*`): задан ровно один из двух.
    `phone_enc` — номер, куда ушёл код (для ребёнка при согласии — номер родителя).
    """

    __tablename__ = "accounts_flow"
    __table_args__ = (
        CheckConstraint(_one_of("kind", FLOW_KINDS), name="kind"),
        CheckConstraint(_one_of("state", FLOW_STATES), name="state"),
        CheckConstraint("(phone_index IS NULL) <> (email_index IS NULL)", name="contact_xor"),
    )

    kind: Mapped[str] = mapped_column(String(24))
    state: Mapped[str] = mapped_column(String(24))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    phone_enc: Mapped[str | None] = mapped_column(Text)
    phone_index: Mapped[str | None] = mapped_column(String(80), index=True)
    email_enc: Mapped[str | None] = mapped_column(Text)
    email_index: Mapped[str | None] = mapped_column(String(80), index=True)
    birth_date_enc: Mapped[str | None] = mapped_column(Text)
    is_minor: Mapped[bool | None] = mapped_column(Boolean)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), index=True
    )
    consent_version_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_consent_version.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # True: получатель подтвердил поток верным кодом. Поток, начатый в режиме без кодов,
    # остаётся False: после включения кодов его нельзя завершить (см. complete_registration).
    code_verified: Mapped[bool] = mapped_column(Boolean, server_default=false())

    @property
    def contact_index(self) -> str:
        """Отпечаток того, куда ушёл код (телефон или почта): для лимитов по получателю."""
        index = self.phone_index if self.phone_index is not None else self.email_index
        if index is None:
            raise ValueError("у потока нет ни телефона, ни почты")
        return index


class Code(UUIDPrimaryKeyMixin, Base):
    """Одноразовый код. Хранится только HMAC с привязкой к потоку."""

    __tablename__ = "accounts_code"

    flow_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_flow.id", ondelete="CASCADE"), index=True
    )
    code_mac: Mapped[str] = mapped_column(String(80))
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuthSession(UUIDPrimaryKeyMixin, Base):
    """Серверная сессия. Владелец — пользователь или гость (ровно одно поле)."""

    __tablename__ = "accounts_session"
    __table_args__ = (CheckConstraint("(user_id IS NULL) <> (guest_id IS NULL)", name="owner_xor"),)

    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), index=True
    )
    guest_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_guest.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    absolute_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ParentLink(UUIDPrimaryKeyMixin, Base):
    """Согласие родителя за ребёнка: шифрованный телефон родителя и его отпечаток.

    У ребёнка не больше одной действующей (не отозванной) связи: частичный уникальный индекс.
    """

    __tablename__ = "accounts_parent_link"
    __table_args__ = (
        Index(
            "uq_accounts_parent_link_active_child",
            "child_id",
            unique=True,
            postgresql_where=text("revoked_at IS NULL"),
        ),
    )

    child_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), index=True
    )
    parent_phone_enc: Mapped[str] = mapped_column(Text)
    parent_phone_index: Mapped[str] = mapped_column(String(80), index=True)
    consent_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_consent_version.id", ondelete="RESTRICT")
    )
    consented_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # True: родитель подтвердил согласие кодом на свой номер. False: согласие дано в режиме
    # без кодов или до появления признака (старые записи).
    phone_verified: Mapped[bool] = mapped_column(Boolean, server_default=false())


class UserConsent(UUIDPrimaryKeyMixin, Base):
    """Выданное согласие: кто дал (сам или родитель), когда, какая версия текста.

    На одну версию у пользователя не больше одного действующего (не отозванного) согласия.
    """

    __tablename__ = "accounts_user_consent"
    __table_args__ = (
        CheckConstraint(_one_of("given_by", GIVEN_BY), name="given_by"),
        Index(
            "uq_accounts_user_consent_active",
            "user_id",
            "consent_version_id",
            unique=True,
            postgresql_where=text("withdrawn_at IS NULL"),
        ),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), index=True
    )
    consent_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_consent_version.id", ondelete="RESTRICT")
    )
    given_by: Mapped[str] = mapped_column(String(16))
    parent_link_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_parent_link.id", ondelete="SET NULL")
    )
    given_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DeletionRequest(UUIDPrimaryKeyMixin, Base):
    """Запрос на удаление и отзыв согласий. До retain_until данные хранятся, потом обезличивание."""

    __tablename__ = "accounts_deletion_request"
    __table_args__ = (
        CheckConstraint(_one_of("state", DELETION_STATES), name="state"),
        Index(
            "uq_accounts_deletion_request_open",
            "user_id",
            unique=True,
            postgresql_where=text("state = 'requested'"),
        ),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), index=True
    )
    state: Mapped[str] = mapped_column(String(16))
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    retain_until: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuditEvent(UUIDPrimaryKeyMixin, Base):
    """Журнал: кто, что, над чем, когда. Персональных данных в открытом виде нет."""

    __tablename__ = "accounts_audit_event"
    __table_args__ = (
        CheckConstraint(_one_of("outcome", AUDIT_OUTCOMES), name="outcome"),
        CheckConstraint(_one_of("actor_kind", ACTOR_KINDS), name="actor_kind"),
    )

    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()"), index=True
    )
    action: Mapped[str] = mapped_column(String(64))
    outcome: Mapped[str] = mapped_column(String(16))
    actor_kind: Mapped[str | None] = mapped_column(String(16))
    actor_id: Mapped[uuid.UUID | None] = mapped_column(Uuid())
    target_kind: Mapped[str | None] = mapped_column(String(32))
    target_id: Mapped[uuid.UUID | None] = mapped_column(Uuid())
    request_id: Mapped[str | None] = mapped_column(String(64))


class AccountConsultation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One questionnaire per guest; attached atomically when an account is created."""

    __tablename__ = "accounts_consultation"
    guest_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_guest.id", ondelete="CASCADE"), unique=True
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("accounts_user.id", ondelete="CASCADE"), index=True
    )
    payload_enc: Mapped[str] = mapped_column(Text)
    consent_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts_consent_version.id", ondelete="RESTRICT")
    )
    main_target_score: Mapped[int | None] = mapped_column(SmallInteger)
    main_target_score_range: Mapped[str | None] = mapped_column(String(16))
    daily_minutes: Mapped[int] = mapped_column(SmallInteger)
