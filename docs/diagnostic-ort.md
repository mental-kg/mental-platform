# Диагностические пробники ОРТ

Сценарий согласован 10.11.2026: лендинг → https://app.mental.kg/probniki → короткий / полный ОРТ → профиль и согласие → задания → результат. Вход не требуется. Источники контракта: обновлённый API guide с примерами от 08–10.11.2026, [Swagger](https://api.mental.kg/api/docs), публичные metadata и consent проверены 10.11.2026.

## Маршруты и внешний API

Production base: `https://api.mental.kg/api/v1`; dev `/backend-api` через Vite proxy. Все запросы через shared/api, credentials include, AbortSignal, timeout 12 секунд; без X-Requested-With. Zod валидирует используемые поля. Пароль документации в приложении отсутствует.

| Метод и путь                                            | Контракт                                                                                               |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| GET /mock-exam/exams                                    | items: variant short/full, question_count, maximum_duration_sec, sections, regions                     |
| GET /legal/consent                                      | version, text, stored_outside_kg                                                                       |
| POST /trial/start                                       | name, phone, consent_version; ответ lead_id, guest, guest_id                                           |
| GET /mock-exam/attempts/active                          | attempt: snapshot или null; 401 до идентификации — нет активной попытки                                |
| POST /mock-exam/attempts                                | Idempotency-Key; variant, locale ru-KG, profile {full_name,phone,school_number,region}; snapshot       |
| GET /mock-exam/attempts/:id                             | snapshot: id, variant, status, revision, server_now, current_section_id, sections, answers, navigation |
| GET /mock-exam/attempts/:id/sections/:section/questions | questions и passages, без ключа ответов                                                                |
| PUT /mock-exam/attempts/:id/answers/:question           | {option_id: кириллическая А–Д, sequence}; ACK attempt_id, question_id, accepted                        |
| POST /mock-exam/attempts/:id/sections/:section/complete | Idempotency-Key; expected_answer_versions текущего раздела                                             |
| POST /mock-exam/attempts/:id/finish                     | Idempotency-Key; expected_answer_versions всей попытки                                                 |
| GET /mock-exam/attempts/:id/result                      | score, summary, sections, skills_preview                                                               |

Обновлённый контракт допускает `navigation: null`, `variant: null` у исторических попыток и null в необязательных полях passages. Пустая навигация нормализуется в начало; неизвестный вариант не выдаётся за полный, metadata ищется также по exam_id. Complete возвращает `{operation_id, attempt}`, finish — `{operation_id, attempt_id, status, result_version}`. ACK и ответы завершения проверяются на принадлежность текущей попытке.

Короткий вариант: 20 вопросов / 900 секунд, полный: 150 / 5400. Значения и разделы читаются из API, а не из локального банка. Профиль: имя и фамилия, +996 и 9 цифр, номер школы (1–5 цифр), регион из metadata. Consent показывается с сервера, версия уходит только после явного чекбокса. Создание лида не происходит при загрузке страницы или автоматическом retry. После успешного identify повторяется только создание попытки; активная попытка имеет приоритет над выбранным вариантом.

`guest_id` хранится под `mental-guest-id` и передаётся как X-Guest-Id согласно backend guide. Auth-токены не сохраняются. Cookie сессии определяет сервер. Новая попытка не импортирует старое localStorage-состояние `/ort`.

## Надёжность

Оптимистический UI → commit IndexedDB → последовательные versioned PUT → проверка ACK → commit удаления только подтверждённой версии. Все промежуточные версии сохраняются: backend требует строго следующий sequence, поэтому очередь не схлопывается. Ошибка хранилища блокирует отправку/завершение и не выдаётся за успех. Reconciliation сверяет серверные версии, убирает потерянный ACK, оставляет новые pending. Просроченные неотправленные изменения исключаются с явным предупреждением.

Zustand хранит только scoped локальный журнал; snapshots, metadata, questions и result — TanStack Query. Навигация по вопросам сохраняется локально в журнале, между устройствами не синхронизируется. Web Lock предотвращает редактирование одной попытки в двух вкладках и освобождается после остановки controller при Strict Mode cleanup. Повторная сверка — focus, online и 15 секунд. Нужен успешный серверный GET для восстановления, cold offline запуск не поддержан.

Таймер = deadline_at − server_now − elapsed performance.now. Изменение локальных часов не меняет оставшееся время. При нуле интерфейс блокирует ответы и запрашивает серверный переход. Завершение сначала дожидается ACK всех ответов; точный body и ключ операции фиксируются в IndexedDB. После неоднозначного сбоя ответы блокируются до подтверждения перехода либо повтора той же операции. Double finish объединяется в один Promise. Результат загружается только с сервера, оценка явно тренировочная.

## Стенд и запуск

VITE_ENABLE_DIAGNOSTIC_MOCKS=true — отдельный development MSW. Метаданные и тестовые задания находятся только в app/mocks; production isolation check исключает их. Стенд моделирует guest ownership, строгие версии, дедлайны, idempotency и результат. Это не полноценный backend.

С реального API выполнялись только чтение metadata/consent/OpenAPI и preflight. В рабочей CRM не создавались тестовые лиды и попытки. Успешный вход и перенос попыток на живом API ещё не проверены: тестового аккаунта ученика нет.

Повторная проверка 10.11.2026: preflight Origin https://app.mental.kg для auth/login и mock-exam/attempts принят сервером. Разрешены credentials, Content-Type, X-Guest-Id и Idempotency-Key. Прежний блок CORS устранён на backend. Разработка продолжает использовать Origin https://mental.kg через dev proxy.

## Дизайн

Расширение существующей Uxcel-inspired системы, Google Sans и брендовые токены. Референсы: [выбор и начало assessment](https://mobbin.com/flows/ad2d1490-8529-4013-b250-2669e4d2e698), [правила](https://mobbin.com/flows/703273ad-ee00-49a6-a696-918868f1a4b4). Два сравнимых варианта, отдельные правила и форма, спокойный экран вопроса, итог по разделам. Новые зависимости и raster assets не добавлялись.

## Проверки реализации

Typecheck, ESLint, Steiger/import boundaries, Prettier и production build/isolation проверены. Vitest: 132/132. Полный запуск Playwright после обновления контракта: 103/104; один мобильный тест dropdown отправлял Enter до асинхронного переноса фокуса Radix. Добавлено ожидание фокуса, повторный целевой запуск auth + dropdown: 18/18, desktop и mobile. Проверены вход по телефону/почте, гостевой заголовок, отказ учебного доступа, cookie после reload, Retry-After, короткий тест целиком, полный вариант, offline/reconnect, серверный deadline, вторая вкладка, согласие и завершение. Unit-тесты покрывают гонку старого ACK, ошибку диска, потерянный ACK, просроченные изменения, double finish/повтор неоднозначной операции, новые nullable-поля и принадлежность ACK попытке.

Визуальная проверка desktop1440 и Pixel7 выполнена для выбора, формы, теста и результата. Независимый finish review: ship UI, без существенных замечаний. Это не подтверждение живого прохождения и не измерение Core Web Vitals.

Лендинг: typecheck и build успешны, trial CTA в сгенерированных RU/KG HTML ведёт на app.mental.kg/probniki. ESLint даёт существующее предупреждение unused cards в journey-carousel.tsx; verify:build останавливается на текущем бюджете initial JS (201858 bytes gzip). Этот бюджет и посторонний carousel не изменялись в рамках подключения ссылки. Скриншоты/сервер лендинга не запускались по его AGENTS.md.
