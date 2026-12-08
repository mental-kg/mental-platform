"""Настройки из переменных окружения и файла .env в корне проекта.

Любая ошибка настроек останавливает запуск одной строкой без трассировки. Значения
секретов в сообщения не попадают. По умолчанию окружение production: закрыто всё,
что нужно только для разработки (документация API без пароля, незашифрованный CORS, DEBUG).
"""

import json
import re
from pathlib import Path
from typing import Annotated, Literal, Self

from pydantic import Field, SecretStr, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict, SettingsError

from mental.core.clientaddr import parse_trusted_proxies
from mental.core.security.keys import parse_key
from mental.core.workhours import parse_work_hours

PROJECT_ROOT = Path(__file__).resolve().parents[3]
ENV_FILE = PROJECT_ROOT / ".env"
PASSWORD_MIN_LENGTH_FLOOR = 8
PASSWORD_MAX_LENGTH_CEILING = 128
CRM_SERVICE_KEY_MIN_LENGTH = 32
DOCS_PASSWORD_MIN_LENGTH = 24
_DEV_ENVIRONMENTS = frozenset({"local", "test"})


def _checked_key(secret: SecretStr) -> bytes:
    try:
        return parse_key(secret.get_secret_value())
    except ValueError as exc:
        raise ValueError(str(exc)) from None


# Самая широкая подсеть без флага: IPv4 /24, IPv6 /48 (см. TRUSTED_PROXIES_ALLOW_WIDE).
_WIDEST_PREFIX_V4 = 24
_WIDEST_PREFIX_V6 = 48
_IPV6_VERSION = 6


# Локальный фронтенд разработчика (npm run dev на его ноутбуке) против боевого API: http, но только
# этот компьютер — чужой сайт с такого адреса прийти не может. Решение владельца 14.11.2026.
_LOCAL_ORIGIN = re.compile(r"http://(localhost|127\.0\.0\.1)(:\d{1,5})?")
# Поддержка (Telegram): форматы токена бота, имени, секрета вебхука, Telegram ID.
_BOT_TOKEN = re.compile(r"\d{5,15}:[A-Za-z0-9_-]{30,64}")
_BOT_USERNAME = re.compile(r"[A-Za-z][A-Za-z0-9_]{3,30}[Bb][Oo][Tt]")
_WEBHOOK_SECRET = re.compile(r"[A-Za-z0-9_-]{32,256}")
_TG_ID = re.compile(r"[1-9]\d{0,15}")
_SIMPLE_EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
SUPPORT_OPERATOR_NAME_MAX = 32


class ConfigurationError(Exception):
    """Настройки заданы неверно. Сообщение безопасно для вывода в консоль."""


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: Literal["local", "test", "staging", "production"] = "production"
    learn_min_items_per_unit: int = Field(default=30, ge=1)
    learn_xp: dict[str, Annotated[int, Field(ge=0, le=1000)]] = Field(
        default_factory=lambda: {
            "entry": 5,
            "theory": 5,
            "practice": 10,
            "mini_test": 15,
            "fixing": 5,
            "review": 5,
            "section_test": 30,
            "mock": 50,
            "day": 10,
        }
    )
    learn_xp_first_mini_pass: int = Field(default=5, ge=0, le=100)
    learn_streak_weekly_freezes: int = Field(default=1, ge=0, le=7)
    learn_mock_retry_minutes: int = Field(default=5, ge=1, le=60)
    learn_diagnostic_minutes: int = Field(default=15, ge=1, le=60)
    learn_diagnostic_cooldown_days: int = Field(default=30, ge=1, le=365)
    learn_diagnostic_counts: dict[str, Annotated[int, Field(ge=1, le=20)]] = Field(
        default_factory=lambda: {"math": 8, "analogies": 5, "grammar": 5, "reading": 3}
    )
    learn_assessment_min_samples: int = Field(default=2, ge=1, le=20)
    learn_strong_fraction: float = Field(default=0.75, gt=0, le=1)
    learn_gap_fraction: float = Field(default=0.45, ge=0, lt=1)
    learn_forecast_uncertainty: float = Field(default=0.5, gt=0, le=1)
    learn_forecast_min_uncertainty: float = Field(default=0.05, gt=0, le=0.5)
    learn_forecast_recommendations: int = Field(default=3, ge=1, le=10)
    learn_forecast_history: int = Field(default=30, ge=1, le=365)
    learn_daily_minutes: int = Field(default=30, ge=1, le=240)
    learn_unit_minutes: int = Field(default=15, ge=1, le=120)
    learn_step_minutes: dict[str, Annotated[int, Field(ge=1, le=240)]] = Field(
        default_factory=lambda: {
            "entry": 3,
            "theory": 4,
            "practice": 5,
            "mini_test": 5,
            "fixing": 5,
            "prerequisites": 4,
            "rework_theory": 3,
            "rework_practice": 4,
            "rework_test": 4,
        }
    )
    learn_plan_review_fraction: float = Field(default=0.2, gt=0, le=1)
    learn_plan_final_review_fraction: float = Field(default=0.35, gt=0, le=1)
    learn_plan_subject_window_days: int = Field(default=2, ge=1, le=14)
    learn_plan_short_day_minutes: int = Field(default=30, ge=1, le=240)
    learn_plan_short_day_subjects: int = Field(default=2, ge=1, le=10)
    learn_plan_final_days: int = Field(default=14, ge=1, le=90)
    learn_plan_high_weight: float = Field(default=1.0, gt=0)
    learn_plan_recurring_mistake_units: int = Field(default=3, ge=2, le=20)
    learn_plan_week_days: int = Field(default=7, ge=1, le=14)
    learn_plan_mock_interval_days: int = Field(default=14, ge=1, le=90)
    learn_plan_final_mock_days: int = Field(default=7, ge=1, le=30)
    learn_plan_mock_minutes: int = Field(default=90, ge=1, le=240)
    learn_mock_poll_seconds: int = Field(default=15, ge=1, le=300)
    learn_mock_batch_size: int = Field(default=4, ge=1, le=20)
    learn_section_reopen_misses: int = Field(default=2, ge=1, le=10)
    learn_review_reopen_misses: int = Field(default=2, ge=1, le=10)
    learn_section_questions_per_unit: int = Field(default=3, ge=2, le=10)
    learn_section_pass_fraction: float = Field(default=0.8, gt=0, le=1)
    learn_section_retry_days: int = Field(default=1, ge=1, le=30)
    learn_section_minutes_per_question: float = Field(default=1.0, gt=0, le=10)
    learn_section_extra_questions: int = Field(default=1, ge=1, le=5)
    learn_section_close_call_days: int = Field(default=3, ge=1, le=30)
    learn_review_intervals: list[Annotated[int, Field(ge=1, le=365)]] = Field(
        default_factory=lambda: [1, 7, 21, 45], min_length=1, max_length=12
    )
    learn_mistake_correct_days: int = Field(default=2, ge=1, le=14)
    learn_warmup_minutes: int = Field(default=5, ge=1, le=30)
    learn_warmup_questions: int = Field(default=5, ge=1, le=20)
    learn_reading_minutes_per_passage: float = Field(default=2.0, ge=0, le=10)
    learn_entry_questions: int = Field(default=3, ge=1, le=10)
    learn_practice_questions: int = Field(default=5, ge=1, le=20)
    learn_theory_examples: int = Field(default=2, ge=1, le=5)
    learn_mini_questions: int = Field(default=5, ge=2, le=20)
    learn_mini_pass: int = Field(default=4, ge=1, le=20)
    learn_mini_own_pass: int = Field(default=3, ge=1, le=20)
    learn_mini_failure_limit: int = Field(default=2, ge=1, le=10)
    learn_base_questions: int = Field(default=2, ge=1, le=10)
    learn_help_delay_days: int = Field(default=2, ge=1, le=30)
    learn_rework_questions: int = Field(default=3, ge=1, le=10)
    learn_rework_pass: int = Field(default=2, ge=1, le=10)
    learn_review_questions: int = Field(default=3, ge=2, le=10)
    learn_reading_max_q_per_passage: int = Field(default=3, ge=1, le=10)
    learn_ort_min_difficulty: int = Field(default=3, ge=1, le=5)
    learn_initial_theta: float = Field(default=3, ge=1, le=5)
    learn_target_correct: float = Field(default=0.75, gt=0, lt=1)
    learn_ability_step: float = Field(default=0.8, gt=0, le=2)
    learn_max_answer_seconds: int = Field(default=600, ge=1, le=3600)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    # Документация API (/api/docs, /api/redoc, /api/openapi.json).
    # local и test: по умолчанию открыта без пароля, API_DOCS=false закрывает.
    # Остальные окружения: закрыта; API_DOCS=true открывает её только при заданном DOCS_PASSWORD
    # (не короче 24 символов), доступ по HTTP Basic. Без пароля приложение не стартует.
    api_docs: bool | None = None
    docs_password: SecretStr | None = None

    database_url: SecretStr
    test_database_url: SecretStr | None = None
    # Redis: общий лимит запросов между процессами и фоновые задачи. Адрес секретный.
    redis_url: SecretStr | None = None
    test_redis_url: SecretStr | None = None
    # memory: счётчики в памяти процесса (разработка). redis: общие для всех процессов.
    # В production допустим только redis.
    rate_limit_backend: Literal["memory", "redis"] = "memory"
    # При недоступном Redis чтение (GET/HEAD) проходит без лимита с предупреждением в логе.
    # Вход, регистрация и коды всё равно получают 503. Решение владельца.
    rate_limit_fail_open_reads: bool = True
    # Таймаут сокета Redis и проверки в /health/ready. Короткий, чтобы не держать запрос.
    redis_timeout_seconds: float = Field(default=1.0, gt=0, le=10)
    # Размер пула соединений Redis на процесс. Лишние запросы ждут свободного соединения.
    redis_max_connections: int = Field(default=50, ge=1, le=1000)
    # Пул соединений: переполнение и таймаут ожидания, чтобы запрос не висел без конца.
    db_pool_size: int = Field(default=5, ge=1, le=50)
    db_max_overflow: int = Field(default=10, ge=0, le=100)
    db_pool_timeout_seconds: int = Field(default=5, ge=1, le=60)
    db_pool_recycle_seconds: int = Field(default=1800, ge=60, le=86_400)
    db_connect_timeout_seconds: int = Field(default=3, ge=1, le=30)
    # Сколько ждать ответа базы на /health/ready, прежде чем вернуть 503.
    health_db_timeout_seconds: float = Field(default=2.0, gt=0, le=10)

    cors_origins: list[str] = Field(default_factory=list)
    # Адреса и подсети прокси, которым доверяем X-Forwarded-For. По умолчанию никому.
    trusted_proxies: list[str] = Field(default_factory=list)
    # Широкие подсети (IPv4 короче /24, IPv6 короче /48) доверяют любому хосту сети подменять
    # адрес клиента. Допускаются только при явном флаге (Cloudflare публикует такие диапазоны).
    trusted_proxies_allow_wide: bool = False
    # Предохранитель от потока с одного адреса (core/floodguard.py): запросов в минуту на процесс
    # uvicorn. Замер 19.11.2026: пик одного адреса (класс за общим адресом школы) 208 в минуту
    # на все сайты, 59 за 10 с на API. С сессией или X-Guest-Id: личный порог и общий потолок
    # адреса; без них — порог адреса ниже. Счётчики в памяти процесса: при 3 процессах потолок
    # до 3 раз выше. Замер на копии стека: 30 пропущенных запросов в секунду в базу от одного
    # адреса уже давали классу хвост 5 с (пул соединений), поэтому пороги низкие; признанные
    # сессии в потолок адреса не входят (класс в него не упирается).
    flood_guard_enabled: bool = True
    flood_guard_per_address: int = Field(default=600, ge=10, le=1_000_000)
    flood_guard_per_anonymous: int = Field(default=300, ge=10, le=1_000_000)
    flood_guard_per_identity: int = Field(default=240, ge=10, le=1_000_000)
    # POST /api/v1/auth/* с одного адреса (кроме признанных сессий): вход, регистрация, сброс.
    # Класс из 40–50 учеников регистрируется и входит разом: до ~150 запросов, и они могут прийти
    # в один процесс. Поток неверных входов при этом ≤ 3 × 150 в минуту (замер: 60 в секунду
    # уже вредили классу).
    flood_guard_per_auth: int = Field(default=150, ge=10, le=1_000_000)
    # Лимит тела обычного запроса; для загрузок (если появятся) задаётся отдельно.
    max_body_bytes: int = Field(default=65_536, ge=1024, le=1_048_576)

    # Заготовки безопасных заголовков и cookie. Cookie пока не выставляются.
    hsts_enabled: bool = True
    hsts_max_age_seconds: int = Field(default=31_536_000, ge=0)
    cookie_secure: bool = True
    cookie_samesite: Literal["lax", "strict"] = "lax"

    # Подтверждение телефона кодом. True — обычный режим (SMS/Telegram). False — временный режим
    # без кодов, пока нет провайдера: регистрация и согласие родителя без кода, восстановление
    # пароля по телефону ОТКЛЮЧЕНО (иначе любой мог бы сменить чужой пароль, зная номер).
    # Риск режима: любой может занять чужой номер. Включать только осознанно.
    phone_verification_required: bool = True

    # Подтверждение почты кодом (вход по почте). Смысл тот же, что у phone_verification_required:
    # False — временный режим без кодов, сброс пароля по почте ОТКЛЮЧЁН (иначе любой мог бы
    # сменить чужой пароль, зная адрес). Риск режима: любой может занять чужую почту.
    email_verification_required: bool = True
    # Resend (отправка кодов на почту). Без ключа вне local отправка отказывает (fail closed).
    # Отправитель должен принадлежать домену, подтверждённому в Resend; onboarding@resend.dev —
    # тестовый адрес Resend, письма с него идут только владельцу аккаунта Resend.
    resend_api_key: SecretStr | None = None
    email_from: str = "Mental <onboarding@resend.dev>"

    # Шаг согласия родителя для младше 14 лет. False (решение владельца 08.11.2026): все
    # регистрируются одинаково и сразу получают доступ. True: прежний шаг с номером родителя.
    parent_consent_required: bool = False

    # Согласие гостя при старте (`POST /guest/start`, поле consent_version). False: поле
    # необязательное (фронтенд пока его не шлёт). True: без него старт гостя получает 422
    # consent_required. Включать только после того, как фронтенд начнёт отправлять согласие.
    guest_consent_required: bool = False

    # Мягкие лимиты с одного адреса в час (школа и оператор связи делят адрес). Решение владельца
    # 08.11: гость 300, регистрация 200 (было 50). Лимиты по номеру телефона не меняются.
    guest_start_limit_per_hour: int = Field(default=300, ge=1, le=1_000_000)
    register_limit_per_hour: int = Field(default=200, ge=1, le=1_000_000)

    password_hash_workers: int = Field(default=4, ge=1, le=16)
    # Сколько запросов на процесс может ждать свободный поток Argon2; сверх этого — сразу 503
    # service_busy (Retry-After 2), а не очередь, держащая соединения API (замер 19.11.2026).
    # 64: класс из 40–50 человек, завершающий регистрацию разом в одном процессе, не получает 503.
    password_hash_queue: int = Field(default=64, ge=1, le=10_000)
    # Минимум 8 (решение владельца 03.11). Политика настраиваемая, по умолчанию 8.
    password_min_length: int = Field(
        default=PASSWORD_MIN_LENGTH_FLOOR,
        ge=PASSWORD_MIN_LENGTH_FLOOR,
        le=PASSWORD_MAX_LENGTH_CEILING,
    )

    field_encryption_active_key_version: int = Field(ge=1)
    field_encryption_keys: dict[int, SecretStr]
    phone_hmac_key: SecretStr
    # Ключ служебного доступа CRM (заголовок X-Service-Key). Без него маршрутов CRM нет вовсе.
    client_errors_retention_days: int = Field(default=30, ge=1, le=365)
    crm_service_key: SecretStr | None = None

    # Исходящая связь с CRM (заявки «телефон перед пробником»). Оба значения заданы: платформа
    # отправляет заявки и этапы в CRM. Не заданы: заявки сохраняются, отправка ждёт (ничего
    # не ломается). Ключ тот же, что `PLATFORM_SERVICE_KEY` на стороне CRM (отдельный от
    # CRM_SERVICE_KEY, который открывает CRM доступ к платформе).
    crm_url: str | None = None
    crm_leads_key: SecretStr | None = None
    # Сколько часов незавершённая попытка пробника считается идущей; потом этап «бросил».
    trial_abandon_after_hours: int = Field(default=3, ge=1, le=72)
    # Повтор того же номера в этом окне не создаёт новую заявку.
    trial_dedup_hours: int = Field(default=24, ge=1, le=168)
    # Как часто фоновая работа проверяет этапы и отправляет заявки в CRM. 0 — выключено.
    trial_sync_interval_seconds: int = Field(default=60, ge=0, le=3600)
    # События подписки в CRM (регистрация и пробный период, включение, продление, отмена,
    # истечение). Включено: уходят тем же циклом и той же связью CRM_URL/CRM_LEADS_KEY, что заявки
    # пробника; без связи копятся в очереди. False — не собираются и не отправляются.
    crm_subscriptions_sync: bool = True
    # Передавать ли в CRM имя, телефон и почту ученика (только 14+, аккаунт открыт). Решение
    # владельца: текст согласия платформы о передаче в CRM и звонках пока ничего не говорит.
    # Выключено: CRM видит подписку, класс и связь с заявкой пробника, без личных данных.
    crm_student_contacts: bool = False
    # За сколько часов до конца пробного периода отправить в CRM «пробный скоро закончится».
    crm_trial_ending_hours: int = Field(default=48, ge=1, le=168)

    # Закрывать ли доступ после конца подписки. Действующая подписка (пробная или платная)
    # открывает платные возможности пробника всегда, от настройки это не зависит.
    # False (по умолчанию): после конца подписки ничего не закрывается. True: без действующей
    # подписки занятия (`require_study_access`) отвечают 403 subscription_required.
    # Включение — решение владельца: иначе через 7 дней закроется доступ тестовым аккаунтам.
    subscription_enforcement: bool = False

    # Практика чтения: экран загружает текст через
    # `GET /api/v1/practice/attempts/{id}/passages`. Настройку можно выключить, если банк чтения
    # временно недоступен.
    practice_reading_enabled: bool = True

    # Сколько раз в сутки один ученик или гость может начать пробник (POST /mock-exam/attempts).
    # Учитывается каждый запрос старта, в том числе вернувший уже открытую попытку. Было 5 —
    # мешало команде проверять платформу (14.11.2026); лимит по адресу (100 в час) не меняется.
    exam_starts_per_day: int = Field(default=30, ge=1, le=1000)

    # Поддержка учеников через Telegram-бота (модуль support, docs/specs/support.md). Без токена
    # модуль выключен: вебхук отвечает 404, /support/channels отдаёт только почту. С токеном
    # обязательны имя бота, секрет вебхука и id группы операторов. Значения секретов и Telegram ID
    # в логи и сообщения об ошибках не попадают.
    support_bot_token: SecretStr | None = None
    support_bot_username: str | None = None
    support_webhook_secret: SecretStr | None = None
    support_group_id: int | None = None
    # JSON {"<telegram id>": "Ислам"}: кто отвечает из группы и как подписывается ученику.
    support_operators: Annotated[dict[str, str], NoDecode] = Field(default_factory=dict)
    support_email: str = "support@mental.kg"
    # Рабочее время для автоответа и метрик, Бишкек. Решение владельца не принято (по умолчанию).
    support_hours: str = "пн–сб 10:00–20:00"
    support_autoclose_hours: int = Field(default=72, ge=1, le=24 * 60)
    support_reopen_days: int = Field(default=7, ge=1, le=90)
    # Предложение проекта, не проверено юристом.
    support_retention_days: int = Field(default=365, ge=30, le=3650)
    # Имя и телефон ученика в карточке для операторов (только 14+, аккаунт открыт).
    support_show_contacts: bool = False

    @property
    def support_enabled(self) -> bool:
        """Модуль поддержки включён, только когда задан токен бота."""
        return self.support_bot_token is not None

    @property
    def docs_requires_password(self) -> bool:
        """Вне local и test документация открывается только по паролю."""
        return self.app_env not in _DEV_ENVIRONMENTS

    @property
    def docs_enabled(self) -> bool:
        """Закрыто при ошибке: вне dev нужны и API_DOCS=true, и годный пароль."""
        if not self.docs_requires_password:
            return self.api_docs is not False
        return self.api_docs is True and docs_password_problem(self) is None

    @field_validator("database_url", "test_database_url", mode="after")
    @classmethod
    def _normalize_database_url(cls, value: SecretStr | None) -> SecretStr | None:
        if value is None:
            return None
        url = value.get_secret_value()
        if url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url.removeprefix("postgresql://")
        if not url.startswith("postgresql+psycopg://"):
            raise ValueError("нужен адрес PostgreSQL вида postgresql://...")
        return SecretStr(url)

    @field_validator("crm_url", mode="after")
    @classmethod
    def _check_crm_url(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        url = value.strip().rstrip("/")
        if not url.startswith(("https://", "http://")) or "@" in url or "?" in url:
            raise ValueError("нужен адрес вида https://crm.mental.kg (без логина и параметров)")
        return url

    @field_validator("crm_leads_key", mode="after")
    @classmethod
    def _blank_crm_leads_key_is_unset(cls, value: SecretStr | None) -> SecretStr | None:
        if value is None or not value.get_secret_value().strip():
            return None
        return value

    @field_validator("docs_password", mode="after")
    @classmethod
    def _blank_docs_password_is_unset(cls, value: SecretStr | None) -> SecretStr | None:
        # Пустое значение (compose передаёт DOCS_PASSWORD пустым, когда он не задан) = не задан.
        if value is None or not value.get_secret_value().strip():
            return None
        return value

    @field_validator("resend_api_key", mode="after")
    @classmethod
    def _blank_resend_key_is_unset(cls, value: SecretStr | None) -> SecretStr | None:
        # Пустое значение (compose передаёт переменную пустой, когда она не задана) = не задан.
        if value is None or not value.get_secret_value().strip():
            return None
        return value

    @field_validator("email_from", mode="after")
    @classmethod
    def _blank_email_from_is_default(cls, value: str) -> str:
        return value.strip() or "Mental <onboarding@resend.dev>"

    @field_validator("redis_url", "test_redis_url", mode="after")
    @classmethod
    def _check_redis_url(cls, value: SecretStr | None) -> SecretStr | None:
        if value is None:
            return None
        url = value.get_secret_value()
        if not url.startswith(("redis://", "rediss://")):
            raise ValueError("нужен адрес Redis вида redis://...")
        return value

    @field_validator("cors_origins", mode="after")
    @classmethod
    def _check_cors_origins(cls, origins: list[str]) -> list[str]:
        for origin in origins:
            if origin == "*" or not origin.startswith(("https://", "http://")):
                raise ValueError("CORS: только явные адреса вида https://домен, без '*'")
            if origin.endswith("/"):
                raise ValueError("CORS: адрес без завершающего '/'")
        return origins

    @field_validator("trusted_proxies", mode="after")
    @classmethod
    def _check_trusted_proxies(cls, values: list[str]) -> list[str]:
        _ = parse_trusted_proxies(values)
        return values

    @field_validator("field_encryption_keys", mode="after")
    @classmethod
    def _check_encryption_keys(cls, keys: dict[int, SecretStr]) -> dict[int, SecretStr]:
        for version, secret in keys.items():
            if version < 1:
                raise ValueError("версии ключей шифрования начинаются с 1")
            _ = _checked_key(secret)
        return keys

    @field_validator("phone_hmac_key", mode="after")
    @classmethod
    def _check_phone_hmac_key(cls, secret: SecretStr) -> SecretStr:
        _ = _checked_key(secret)
        return secret

    @model_validator(mode="after")
    def _crm_key_is_strong_and_distinct(self) -> Self:
        if self.crm_service_key is None:
            return self
        value = self.crm_service_key.get_secret_value()
        if not value.strip():
            return self
        if len(value) < CRM_SERVICE_KEY_MIN_LENGTH:
            raise ValueError(f"CRM_SERVICE_KEY: не короче {CRM_SERVICE_KEY_MIN_LENGTH} символов")
        others = {secret.get_secret_value() for secret in self.field_encryption_keys.values()}
        others.add(self.phone_hmac_key.get_secret_value())
        if value in others:
            raise ValueError(
                "CRM_SERVICE_KEY совпадает с другим ключом (шифрования или HMAC): ключи различаются"
            )
        return self

    @model_validator(mode="after")
    def _crm_leads_link_is_complete(self) -> Self:
        if (self.crm_url is None) != (self.crm_leads_key is None):
            raise ValueError("CRM_URL и CRM_LEADS_KEY: задайте оба или ни одного")
        if self.crm_leads_key is None:
            return self
        value = self.crm_leads_key.get_secret_value()
        if len(value) < CRM_SERVICE_KEY_MIN_LENGTH:
            raise ValueError(f"CRM_LEADS_KEY: не короче {CRM_SERVICE_KEY_MIN_LENGTH} символов")
        others = {secret.get_secret_value() for secret in self.field_encryption_keys.values()}
        others.add(self.phone_hmac_key.get_secret_value())
        if value in others:
            raise ValueError(
                "CRM_LEADS_KEY совпадает с ключом шифрования или HMAC: ключи различаются"
            )
        return self

    @field_validator("support_bot_token", "support_webhook_secret", mode="after")
    @classmethod
    def _blank_support_secret_is_unset(cls, value: SecretStr | None) -> SecretStr | None:
        if value is None or not value.get_secret_value().strip():
            return None
        return value

    @field_validator("support_group_id", mode="before")
    @classmethod
    def _blank_group_id_is_unset(cls, value: object) -> object:
        # compose передаёт пустую строку, когда переменная не задана.
        return None if isinstance(value, str) and not value.strip() else value

    @field_validator("support_operators", mode="before")
    @classmethod
    def _parse_operators(cls, value: object) -> object:
        # Разбор JSON вручную: пустая строка из compose = никого (значение в ошибку не попадает).
        if not isinstance(value, str):
            return value
        if not value.strip():
            return {}
        try:
            return json.loads(value)
        except ValueError:
            raise ValueError('JSON {"<telegram id цифрами>": "Имя"}') from None

    @field_validator("support_bot_username", mode="after")
    @classmethod
    def _check_support_bot_username(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        name = value.strip().removeprefix("@")
        if _BOT_USERNAME.fullmatch(name) is None:
            raise ValueError("имя бота вида mental_support_bot (латиница, цифры, _, на bot)")
        return name

    @field_validator("support_operators", mode="after")
    @classmethod
    def _check_support_operators(cls, value: dict[str, str]) -> dict[str, str]:
        cleaned: dict[str, str] = {}
        for tg_id, name in value.items():
            if _TG_ID.fullmatch(tg_id) is None:
                raise ValueError('JSON {"<telegram id цифрами>": "Имя"}')
            short = name.strip()
            if not 1 <= len(short) <= SUPPORT_OPERATOR_NAME_MAX:
                raise ValueError(f"имя оператора 1-{SUPPORT_OPERATOR_NAME_MAX} символов")
            cleaned[tg_id] = short
        return cleaned

    @field_validator("support_hours", mode="after")
    @classmethod
    def _check_support_hours(cls, value: str) -> str:
        return parse_work_hours(value).text

    @field_validator("support_email", mode="after")
    @classmethod
    def _check_support_email(cls, value: str) -> str:
        email = value.strip()
        if _SIMPLE_EMAIL.fullmatch(email) is None:
            raise ValueError("адрес вида support@mental.kg")
        return email

    @model_validator(mode="after")
    def _support_bot_is_complete(self) -> Self:
        if self.support_bot_token is None:
            return self
        if _BOT_TOKEN.fullmatch(self.support_bot_token.get_secret_value()) is None:
            raise ValueError("SUPPORT_BOT_TOKEN: формат токена BotFather (123456:ABC...)")
        if self.support_bot_username is None:
            raise ValueError("SUPPORT_BOT_USERNAME: нужен вместе с SUPPORT_BOT_TOKEN")
        if self.support_group_id is None or self.support_group_id >= 0:
            raise ValueError("SUPPORT_GROUP_ID: нужен id группы операторов (отрицательное число)")
        secret = self.support_webhook_secret
        if secret is None or _WEBHOOK_SECRET.fullmatch(secret.get_secret_value()) is None:
            raise ValueError("SUPPORT_WEBHOOK_SECRET: 32-256 символов A-Za-z0-9_-")
        others = {key.get_secret_value() for key in self.field_encryption_keys.values()}
        others.add(self.phone_hmac_key.get_secret_value())
        for other in (self.crm_service_key, self.crm_leads_key, self.support_bot_token):
            if other is not None:
                others.add(other.get_secret_value())
        if secret.get_secret_value() in others:
            raise ValueError("SUPPORT_WEBHOOK_SECRET совпадает с другим ключом: ключи различаются")
        return self

    @model_validator(mode="after")
    def _docs_password_rules(self) -> Self:
        problem = docs_password_problem(self)
        if problem is not None:
            raise ValueError(problem)
        return self

    @model_validator(mode="after")
    def _trusted_proxies_width(self) -> Self:
        # Значение сети в сообщение не выводим: достаточно имени настройки и правила.
        if self.trusted_proxies_allow_wide:
            return self
        for network in parse_trusted_proxies(self.trusted_proxies):
            limit = _WIDEST_PREFIX_V6 if network.version == _IPV6_VERSION else _WIDEST_PREFIX_V4
            if network.prefixlen < limit:
                raise ValueError(
                    "TRUSTED_PROXIES: подсеть шире /24 (IPv6 шире /48) доверяет любому хосту "
                    "сети подменять адрес клиента. Для Cloudflare: TRUSTED_PROXIES_ALLOW_WIDE=true"
                )
        return self

    @model_validator(mode="after")
    def _active_key_present(self) -> Self:
        if self.field_encryption_active_key_version not in self.field_encryption_keys:
            raise ValueError("активная версия ключа шифрования отсутствует в FIELD_ENCRYPTION_KEYS")
        return self

    @model_validator(mode="after")
    def _keys_are_distinct(self) -> Self:
        encryption = [_checked_key(secret) for secret in self.field_encryption_keys.values()]
        if len(set(encryption)) != len(encryption):
            raise ValueError("FIELD_ENCRYPTION_KEYS: ключи разных версий должны различаться")
        if _checked_key(self.phone_hmac_key) in encryption:
            raise ValueError(
                "PHONE_HMAC_KEY совпадает с ключом шифрования: ключи должны различаться"
            )
        return self

    @model_validator(mode="after")
    def _redis_for_rate_limit(self) -> Self:
        if self.rate_limit_backend == "redis" and self.redis_url is None:
            raise ValueError("REDIS_URL: нужен при RATE_LIMIT_BACKEND=redis")
        return self

    @model_validator(mode="after")
    def _production_rules(self) -> Self:
        if self.app_env != "production":
            return self
        if self.rate_limit_backend != "redis":
            raise ValueError("RATE_LIMIT_BACKEND: в production только redis (общий лимит)")
        if self.log_level == "DEBUG":
            raise ValueError("LOG_LEVEL: DEBUG в production запрещён")
        if any(
            origin.startswith("http://") and not _LOCAL_ORIGIN.fullmatch(origin)
            for origin in self.cors_origins
        ):
            raise ValueError("CORS в production: только https:// или http://localhost")
        if not self.hsts_enabled:
            raise ValueError("HSTS_ENABLED: в production должен быть включён")
        if not self.cookie_secure:
            raise ValueError("COOKIE_SECURE: в production должен быть включён")
        if self.crm_url is not None and not self.crm_url.startswith("https://"):
            raise ValueError("CRM_URL в production: только https://")
        return self


def docs_password_problem(settings: Settings) -> str | None:
    """Что не так с доступом к документации, или None. Значения пароля в текст не попадают.

    Проверяется и при загрузке настроек, и при старте приложения (настройки могли быть
    скопированы с заменой полей, без проверок модели).
    """
    if not settings.docs_requires_password:
        return None
    password = settings.docs_password
    value = password.get_secret_value() if password is not None else ""
    if not value.strip():
        if settings.api_docs is True:
            return (
                "DOCS_PASSWORD: не задан, а API_DOCS=true. Вне local и test документация "
                f"открывается только по паролю не короче {DOCS_PASSWORD_MIN_LENGTH} символов"
            )
        return None
    if len(value) < DOCS_PASSWORD_MIN_LENGTH:
        return f"DOCS_PASSWORD: не короче {DOCS_PASSWORD_MIN_LENGTH} символов"
    others = {key.get_secret_value() for key in settings.field_encryption_keys.values()}
    others.add(settings.phone_hmac_key.get_secret_value())
    if settings.crm_service_key is not None:
        others.add(settings.crm_service_key.get_secret_value())
    if value in others:
        return (
            "DOCS_PASSWORD совпадает с другим ключом (шифрования, HMAC или CRM): "
            "пароль знает фронтенд-разработчик, ключи различаются"
        )
    return None


def load_settings(env_file: Path | None = ENV_FILE) -> Settings:
    """Читает настройки; при ошибке поднимает ConfigurationError без значений и трассировки."""
    try:
        # pydantic подменяет __init__ синтезированным: pyright не видит _env_file
        # (в рантайме параметр есть и работает).
        return Settings(_env_file=env_file)  # pyright: ignore[reportCallIssue]
    except ValidationError as exc:
        problems: list[str] = []
        for error in exc.errors(include_input=False, include_url=False):
            loc = error["loc"]
            name = str(loc[0]).upper() if loc else "SETTINGS"
            if error["type"] == "missing":
                problems.append(f"{name}: не задано")
            else:
                problems.append(f"{name}: {error['msg'].removeprefix('Value error, ')}")
        raise ConfigurationError("Ошибка настроек: " + "; ".join(problems)) from None
    except SettingsError as exc:
        # Ошибка разбора переменной (например, не JSON). Текст исходного значения не выводим.
        match = re.search(r'field "(\w+)"', str(exc))
        name = match.group(1).upper() if match else "SETTINGS"
        raise ConfigurationError(f"Ошибка настроек: {name}: значение не разобрано") from None
