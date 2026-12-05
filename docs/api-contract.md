# API платформы

## Серия занятий

`GET /me/streak` возвращает `{current, best, doneToday, week: [{date, done}]}`.
Даты идут от старой к новой, последний день — сегодняшний по Бишкеку. В серию засчитываются
завершённые уроки, задания плана, практики и пробники. Серия до вчера сохраняется до конца сегодня.

`GET /me/streak/calendar?month=YYYY-MM` возвращает `{month, activeDates, activeDaysCount}`.
Календарь запрашивается при открытии и переключении месяца.

Ответы на завершение занятия, задания плана, тренировки и пробника могут содержать
`streak: {before, after, extendedToday, date}`. Пробник, завершённый по таймеру, может передать
его в снимке попытки. Платформа показывает празднование по этому подтверждению и обновляет кэш
серии. Если прежний API отвечает `404` на сводку серии, показывается прежняя недельная активность
из `/learning/progress`. Календарь требует обновлённого API.

## ОРТ: запуск из аккаунта без анкеты · 14.11.2026

Подготовлено совместное изменение frontend/backend. `POST /mock-exam/attempts` принимает
`{variant, locale: "ru-KG"}` для авторизованного ученика, cookie и `Idempotency-Key`.
`profile` и `X-Guest-Id` не отправляются; `/trial/start` не вызывается. Сервер сам получает
данные аккаунта. Гостю по-прежнему обязательны полная анкета и согласие, без анкеты
сервер отвечает `422 PROFILE_REQUIRED`. Телефон в снимке попытки допускает `null`
для аккаунта без телефона. Ограничения доступа аккаунта остаются серверными.

Серверная правка находится в `mental-platform`, ветка `codex/ort-account-start`.
Она ещё не выложена: перед выпуском frontend требуется выпустить совместимый backend.
Playwright-обработчики в `tests/fixtures/diagnostic-handlers.ts` проверяют оба сценария;
эти данные не попадают в приложение. Подробности — [ОРТ](diagnostic-ort.md).

## Мой путь: API обучения v2

Учебные запросы используют `env.authApiUrl` и cookie аккаунта. `shared/api` передаёт AbortSignal, ограничивает запрос 12 секундами и проверяет ответы по Zod. Схемы находятся в `src/entities/learning-path/model/`. Источник контракта — `docs/openapi.json` и раздел «Обучение v2» из ветки `codex/learning-v2-backend`.

| Метод под `/api/v1`                                                                                                                           | Ответ                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /learn/subjects`, `GET /learn/subjects/{slug}/path`                                                                                      | `items` или предмет, `version`, секции с `sectionTest` и юнитами. Оформление — `color` и `animationKey`, состояние — `state`, `reason`.                                    |
| `GET /learn/units/{slug}`                                                                                                                     | Юнит, `subjectSlug`, `sectionSlug`, `currentStep`, `nextStep`, видимые `prerequisites` со статусами.                                                                       |
| `GET /learn/library/{subject}`                                                                                                                | `units` с `sectionSlug`, источником и опубликованными блоками теории.                                                                                                      |
| `GET /learn/units/{slug}/theory`                                                                                                              | `unitSlug`, `blocks`, разобранные `examples` и `passages`. Доступен в шаге теории.                                                                                         |
| `POST /learn/units/{slug}/theory/complete`                                                                                                    | Актуальный юнит с текущим шагом. Повтор возвращает уже открытую практику.                                                                                                  |
| `POST /learn/units/{slug}/next`, `/review`, `/bases`                                                                                          | Снимок занятия по юниту.                                                                                                                                                   |
| `POST /learn/sections/{slug}/test`, `/learn/diagnostic`, `/learn/mistakes/practice`, `/learn/practice/units/{slug}`, `/learn/practice/warmup` | Снимок занятия, в том числе при продолжении.                                                                                                                               |
| `GET /learn/sessions/{id}`                                                                                                                    | `id`, `kind`, `sequence`, `answeredItemIds`, `questions`, `passages`, `total`, `serverNow`, `deadlineAt`, `finishedAt`.                                                    |
| `POST /learn/sessions/{id}/answers`                                                                                                           | Вход `{itemId, answer, hintUsed, sequence}`. Квитанция включает `feedback`, `similar`, `nextQuestions`, `passages`.                                                        |
| `POST /learn/sessions/{id}/finish`                                                                                                            | `passed`, `unitState`, `sectionState`, `unitClosed`, `sectionClosed`, `unlockedUnits`, `xp`, `streakCurrent`, `reviews`, `diagnostic`. Повтор возвращает сохранённый итог. |
| `GET /learn/diagnostic/result`                                                                                                                | `finishedAt`, оценки предметов и секций, прогноз, рекомендуемые минуты. До первого итога приходит `404 learn_diagnostic_not_found`.                                        |
| `GET /learn/plan/today`, `GET /learn/forecast`                                                                                                | Минуты, шаги с кодами и `outlook`. Прогноз с `estimate`, `history`, `focusUnits`.                                                                                          |
| `GET /learn/me`, `GET /learn/mistakes`                                                                                                        | Очки, серия, цель и дни до ОРТ. Ошибки по коду с `itemId`, `unitSlug`, `source`, `correctDays`.                                                                            |

Ответ варианта передаётся кириллической буквой из API, вписанный ответ — строкой, «Не знаю» в диагностике — `null`. Прогресс растёт по подтверждённой квитанции. При сетевой ошибке повтор отправляет тот же запрос, включая `sequence`. Расхождение квитанции, 409 и 422 приводят к сверке со снимком. `401` открывает вход, `403 subscription_required` — экран подписки, `403 study_access_denied` — проверку доступа, `404` занятия даёт ссылку к пути. Отсчёт использует `deadlineAt - serverNow` и `performance.now()`.

Итог сразу обновляет известные состояния в кэше. План, темы, ошибки, прогноз и сводка перечитываются. `xp` в итоге — прибавка, общий баланс подтверждает `/learn/me`. Прогноз подписан как приблизительный.

### Отличия от прототипа

- Старт возвращает `id` и полный снимок, разбор ответа находится в `feedback`. Текущий шаг и основы возвращает карточка юнита, наличие диагностики — `/learn/diagnostic/result`. Названия шагов плана берутся из пути.
- Для дат повторов и пересдач, порогов тестов, календаря серии, условий примеров в списке ошибок и метаданных досрочного теста нужны дополнительные поля сервера. После старта теста таймер и количество вопросов берутся из снимка.
- Программа v3 содержит источники материалов. В учебном шаге сервер отдаёт разобранные примеры. Для проверки `try` и сохранения конспекта потребуется отдельный контракт. Гостевая диагностика вне текущего сценария.

## Цели ученика и практика: API аккаунта

База `https://api.mental.kg/api/v1` в production и `/auth-api` в development. Cookie сессии, `credentials: include`, JSON, Zod, AbortSignal и 12-секундный timeout идут через `shared/api`. Адреса без завершающего слэша. Контракт сверен с защищённым [Swagger](https://api.mental.kg/api/docs) 11.11.2026. Данные принадлежат авторизованному ученику с доступом к обучению.

`GET /learning/goals` возвращает `{revision, mainTargetScore, subjectTargets, examDate, dailyMinutes, updatedAt, notice}`. `PUT /learning/goals` посылает **все** поля кроме `updatedAt` и `notice`, включая текущую `revision`; незаданные числа и дату передаёт как `null`, предметные цели — `{}`. Основной балл 110–245, предметный 0–100, минуты в день 5–180. Дата — `YYYY-MM-DD`, не раньше текущего дня в Бишкеке. В ответе — новый snapshot; 409 `goals_version_conflict` требует перечитать GET, 422 `goals_invalid_date` требует исправить дату. Текст `notice` показывается у формы, потому что цель не гарантирует официальный результат.

`GET /practice/sets` возвращает группы `main` и `subject`: `available=false` запрещает старт, `activeAttemptId` даёт продолжить, `lastResult` показывает последний итог. `POST /practice/sets/{id}/attempts` без body создаёт попытку или возвращает активную. `GET /practice/attempts/{id}` восстанавливает её после reload. Вопросы содержат варианты и `review:null` до ответа; ключи клиенту заранее не передаются. `POST /practice/attempts/{id}/answers` получает `{questionId, optionId}` и возвращает разбор с правильным ответом и текущий прогресс. Повтор того же ответа идемпотентен; другой ответ на тот же вопрос даёт 409 `practice_already_answered`. После ответа на все вопросы `POST /practice/attempts/{id}/finish` без body возвращает итог; повтор finish идемпотентен, до всех ответов даёт 409 `practice_incomplete`. Результат учебный, не официальный балл ОРТ. У URL `/practice?attempt=<uuid>` есть reload/reconciliation.

`GET /learning/progress` отдаёт серию дней, минуты сегодня и дневную цель, активность за 7 дней, точность, предметы и последний учебный результат. `GET /learning/history?offset=N` отдаёт занятия с `total` и `nextOffset` для пагинации. `/progress` отображает серверные данные, включая даты занятий по времени Бишкека. При `percent: null` интерфейс показывает отсутствие данных о точности. Ответы API подменяются только в автоматических тестах.

## Авторизация: подключённый backend

Источник: [Swagger Mental API](https://api.mental.kg/api/docs), OpenAPI `/api/openapi.json`, проверено 10.11.2026. База `https://api.mental.kg/api/v1`, отдельно от прежнего `VITE_API_URL`. Конфигурация — `VITE_AUTH_API_URL`; default dev `/auth-api` использует Vite proxy, default production — прямой HTTPS API.

| Запрос              | Тело                                                                      | Успех                                                        |
| ------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `POST /auth/login`  | ровно одно из `phone: "+996XXXXXXXXX"` / `email: string`, плюс `password` | `account_status`, `study_access`, `role` и серверная cookie  |
| `GET /me`           | —                                                                         | профиль и те же поля доступа; 401 означает отсутствие сессии |
| `POST /auth/logout` | без тела                                                                  | 204 без JSON; 401 — уже завершённая сессия                   |

Обновлённый guide и Swagger задают обязательные схемы `LoginOut` и `ProfileOut`. Клиент проверяет их через Zod: `account_status` = active / pending_parent_consent / deletion_requested / anonymized, `study_access` = boolean, `role` = student / parent / staff. В профиле обязательны nullable name, phone, email, grade, goal и массив subjects. Почта нормализуется trim + lowercase, принимаются ASCII-адреса до 320 символов. Телефон и почта никогда не отправляются вместе.

После успешного login обязательно выполняется `/me`: сессия подтверждена только после ответа с cookie. Учебные экраны доступны при `account_status: active` и `study_access: true`; остальные состояния показывают причину, повторную проверку и выход. Точные cookie-атрибуты определяет backend; фронтенд cookie не читает и не устанавливает. Swagger Basic Auth не отправляется в эти endpoints и не хранится в проекте.

При наличии сохранённого UUID гостя login отправляет `X-Guest-Id`. Сервер переносит завершённые пробники; активный — только если у аккаунта нет другого активного. Ошибка переноса не обязана отменять вход, поэтому интерфейс не обещает объединение по одному успешному login. Guest ID сохраняется для возможного повтора; недоступность Web Storage не блокирует cookie-вход.

Все запросы используют `shared/api`, `credentials: include`, `cache: no-store`, AbortSignal и timeout 12 секунд; без `X-Requested-With`. Авторизационные mutations не повторяются автоматически. 401 даёт сообщение о телефоне/почте и пароле, 422 — о формате. На 429 кнопка блокируется на `Retry-After` (900 секунд при отсутствии заголовка), на 503 — при наличии этого заголовка; отсчёт использует performance.now. После запроса пароль очищается. Raw error body не показывается и не логируется. `/me` 5xx/network даёт экран повтора и не считается успешным входом или анонимностью.

Сессия хранится только в TanStack Query. Защищённые маршруты не монтируют учебные экраны до проверки `/me`; адрес возврата допускает только известные локальные маршруты платформы. Проверка повторяется при фокусе, восстановлении соединения и раз в минуту. При потере сессии или доступа учебные запросы отменяются, их cache удаляется. При успешном входе/выходе весь Query cache очищается. Сервер независимо проверяет доступ на каждом endpoint; frontend guard отвечает за навигацию.

Локальная разработка: Vite проксирует `/auth-api/*` в `/api/v1/*`, переписывает cookie domain/path для localhost и отправляет development Origin `https://mental.kg`. Proxy включён только в dev server. Повторная проверка 10.11.2026: backend принимает preflight `https://app.mental.kg` с credentials, Content-Type и X-Guest-Id. Прежний блок CORS устранён. Vite preview dev proxy не предоставляет.

### Восстановление пароля

На `/login/reset` действуют методы аккаунта:

| Запрос                               | Тело                                                      | Успех                            |
| ------------------------------------ | --------------------------------------------------------- | -------------------------------- |
| `POST /auth/password/reset/start`    | Ровно одно из `phone` в формате +996 и 9 цифр или `email` | `reset_token`, `code_expires_in` |
| `POST /auth/password/reset/verify`   | `token`, шестизначный `code`                              | `status: verified`               |
| `POST /auth/resend`                  | `token`                                                   | `status: sent`                   |
| `POST /auth/password/reset/complete` | `token`, `password`                                       | `status: password_changed`       |

Клиент использует одинаковое сообщение для отправки независимо от существования аккаунта. Токен и пароль остаются в памяти страницы. Паузы применяют `Retry-After` и монотонный таймер. Доступность отправки определяется настройками backend и его провайдера.

### Регистрация

Публичный `/register` — единственная форма регистрации; оформление общее со страницей входа. Он принимает только разрешённый локальный `redirect` и необязательный список `subjects` через запятую (коды из `CompleteIn`, до десяти уникальных; при неверном коде или дубле весь список отклоняется). Профиль: имя, класс (`graduate` отправляется как 11), цель «Подготовиться к ОРТ», предметы `math`, язык (`kyrgyz_language`, если он есть в `subjects`, иначе `russian_language`) и предметы из ссылки. Без `redirect` ученик попадает в `/path`; вошедший ученик сразу переходит по адресу возврата.

| Запрос                                                                 | Назначение                                                                                                      |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET /legal/consent`                                                   | Текущая версия и текст согласия, включая признак `stored_outside_kg`                                            |
| `POST /auth/register/start`                                            | Ровно один контакт: телефон или почта, плюс `birth_date`; возвращает токен, срок кода и `verification_required` |
| `POST /auth/register/verify`                                           | Проверяет шестизначный код только при `verification_required: true`                                             |
| `POST /auth/register/complete`                                         | Отправляет пароль, имя, класс, цель, предметы и текущую `consent_version`; сервер устанавливает cookie          |
| `POST /auth/parent-consent/start`, `POST /auth/parent-consent/confirm` | Отдельный код для родителя, если аккаунт ожидает его согласия                                                   |
| `GET /me`                                                              | Подтверждает сессию и доступ перед переходом в платформу                                                        |

При `verification_required: false` токен уже подтверждён: одна кнопка вызывает `start` и сразу `complete`, без `verify`. Повторное нажатие с тем же контактом и датой использует тот же токен (лимит — 3 старта в час на получателя). Занятый контакт сервер называет только на `complete` (`409 registration_failed`); форма пишет «Этот номер уже зарегистрирован» или «Эта почта уже зарегистрирована» и ведёт на вход.

Перед `complete` форма читает `GET /consultation` (гостевая cookie): если анкета с mental.kg есть, передаётся `consultation_id`; на ошибке `consultation_*` регистрация повторяется без него. Гостевые пробники переносит сам сервер по cookie гостя. Режим определяется отдельно для телефона и почты; на 11.11.2026 у боевого API телефон возвращает `false`, почта — `true`. Запросы регистрации используют `VITE_AUTH_API_URL`, `credentials: include`, JSON, AbortSignal и timeout; `X-Guest-Id` при наличии передаётся на завершении. Этап согласия родителя после перезагрузки восстанавливается по серверной cookie. Код повторно отправляется только через предусмотренный сервером сценарий. Согласие на реальном API не создаётся в автоматических тестах.

Проверки обновления: 132 unit-теста успешны; полный E2E — 103/104, после исправления ожидания фокуса в отдельном dropdown-тесте повторный auth + dropdown — 18/18. Вход и перенос гостевых пробников на живом аккаунте пока не подтверждены: тестового аккаунта нет.

## Архивный контракт удалённых пробников

Маршруты `/exam/ort` и `/exam/math`, их mock API и клиентские сущности удалены. Актуальный контракт публичных пробников — [diagnostic-ort.md](diagnostic-ort.md). Историческое проектное описание осталось в [ort-math-exam.md](archive/ort-math-exam.md) и не описывает текущую сборку.

## Необязательные визуальные поля практики · 12.11.2026

В вопросах `GET /practice/attempts/{id}` и в `review` ответа `POST /practice/attempts/{id}/answers` допускаются `figure`, `steps`, `graph`. Все поля необязательны; старые ответы API проходят прежнюю схему. Методы, пути и тело отправки ответа `{questionId, optionId}` не меняются. Решение в `steps` передаётся сервером после ответа, как и остальные поля review. UI не проверяет правильность по чертежу или графику.

Структуры, правила ID, ограничения безопасного парсера и JSON-примеры: [Математика и геометрия](math-geometry.md). `GraphSpec.points[].onFunction?: number` привязывает точку к функции по индексу; это необязательное дополнение к `constrain: x|y|none`. Реализованы Zod-валидация и изолированные MSW-примеры; доступность этих полей в production зависит от наполнения backend.

## Тексты для практики чтения

Для активной попытки по чтению фронт загружает `GET /practice/attempts/{id}/passages`. Связь вопроса и текста приходит в `questions[].passageId`. Экран показывает абзацы одиночного текста или обе части пары. Публикацию и доступность наборов определяет бэкенд через `PRACTICE_READING_ENABLED`.

## Курсы и занятия

Каталог загружает `GET /courses`; содержание курса — `GET /courses/{id}`. Экран занятия загружает `GET /lessons/{id}`, включая теорию, варианты, тексты чтения, рисунки и вопросы с вводом ответа. Ответ на пример проверяет `POST /lessons/{id}/try` с полем `latex`. Итог отправляется в `POST /learning/activities/complete` с `kind: "lesson"`, `itemId` и `answers`. Прогресс, история и план обновляются после подтверждения. Незавершённые ответы текущего занятия хранятся в памяти страницы.

В dev и production учебный интерфейс получает данные только из API. Тестовые ответы из `tests/` используются Playwright и Vitest.

## Консультация → регистрация · 03.12.2026

Регистрация проходит на платформе (`/register`); лендинг ведёт сюда и своей формы не имеет.
Аккаунт `pending_parent_consent` завершает согласие родителя без новой анкеты.

Лендинг сохраняет анкету через `PUT /consultation` с гостевой cookie / `X-Guest-Id`,
`{answers, selection, attemptId, consentVersion}`. `attemptId` обязателен только при
выбранной диагностике: сервер проверяет принадлежность и завершение короткого теста.
В `POST /auth/register/complete` передаётся `consultation_id`; сервер использует
сохранённую анкету для профиля и атомарно переносит её и гостевой тест на аккаунт,
создаёт цели занятий и выдаёт предусмотренный сервером пробный период.
Платформа подтверждает сессию через `/me` и открывает адрес возврата.
Пароль, коды и токены регистрации остаются только в памяти браузера.

Для выпуска нужен backend с миграцией `accounts_0005_consultation` и обновлённый
лендинг. Эти изменения подготовлены локально; боевое развёртывание не выполнялось.

## Подписка и тарифы

- `GET /subscription` возвращает план, `none | trialing | active | expired | canceled`, источник, флаги `isActive`, `isTrial`, `trialUsed`, даты пробного и текущего периода, `periodEndsOn` по Бишкеку, `daysLeft`, `secondsLeft`, `enforced`, действия `subscribe` и `renew` и `serverNow`.
- `GET /tariffs` возвращает `items` с кодом, названием, длительностью, ценой в сомах, версией и датой вступления в силу, а также `promo_enabled`. Форма промокода видна только при `true`; отсутствие поля у старого API трактуется как `false`. Клиент принимает цены Decimal как строки или числа.
- `POST /promo/quote` принимает `base_price` и `promo_codes`. Результат содержит базовую и итоговую цену, скидку, применённые проценты, ограничение `cap_pct`, признак `capped` и применённые коды. Недействительный код отвечает `422 promo_invalid`, превышение частоты — `429`.
- `403 subscription_required` обозначает ограничение учебного метода. Фронтенд обновляет статус подписки и показывает выход к тарифам и пробникам.
- Действие с `available: true` разрешает оплату; без эквайринга сервер возвращает `available: false` и `reason: payments_unavailable`.
- `POST /subscription/checkout` принимает `tariff` и `promo_codes`, отвечает `201` заказом: `orderId`, `status` (`created | paid | canceled | expired`), `tariff`, `tariffTitle`, `durationDays`, `baseAmountKgs` и `amountKgs` (строки), `promoCodes`, `paymentUrl` (https или `null`), `expiresAt`, `paidAt`, `serverNow`. Ошибки: `401`, `422 subscription_plan_unknown | promo_invalid | promo_duplicate | invalid_input | order_free`, `429`, `502 payment_provider_error`, `503 payments_unavailable`. Таймаут клиента — 30 секунд.
- `GET /subscription/orders/{orderId}` возвращает тот же заказ; чужой или несуществующий — `404 order_not_found`. Клиент опрашивает раз в 3 секунды до `paid` или `canceled`, а после `expiresAt` ещё 150 секунд по `serverNow`.

## Закладки

`GET /saved?kind=&page=` возвращает `items`, `total`, `page`, `page_size`, `used` и `limit`. Поддерживаются `bank_item`, `exam_question`, `plan_task`, `plan_question` и `lesson`. Метаданные включают `saved_at`, `title`, `subject`, `section`, `parent_id` и `available`. Идемпотентные `PUT` и `DELETE /saved/{kind}/{ref_id}` создают запись или удаляют её. 501-я запись отвечает `409 saved_limit_reached`.

## Настройки и безопасность

- `PATCH /me` принимает изменённые поля `name`, `grade`, `goal` и `subjects`. Контакты отображаются в скрытом виде из серверного профиля.
- `GET /me/settings` и частичный `PATCH` используют `language`, `daily_goal_minutes` (10, 15 или 20), `reminders`, `reminder_time`, `weekly_report`, `new_courses`, `sound` и дату обновления. Показ переключателей доставки зависит от наличия соответствующего сценария на сервере.
- Напоминания о занятиях: `GET /reminders/config` (публично) отдаёт `telegram_bot` и `vapid_public_key`, `null` значит, что канал выключен и его кнопка скрыта. `GET /me/reminders` отдаёт `telegram_linked`, `push_devices`, `reminders`, `reminder_time`. `POST /me/reminders/telegram/link` возвращает одноразовую ссылку `https://t.me/…` (открывается в новой вкладке, при блокировке окна показывается обычная ссылка), `DELETE /me/reminders/telegram` отвязывает чат. `PUT /me/reminders/push` принимает `PushSubscription.toJSON()`, `DELETE /me/reminders/push` — `{ endpoint }`. Service worker `/reminders-sw.js` (scope `/`) показывает уведомление из `{ title, body, url }` и по клику фокусирует открытую вкладку или открывает `url`. Статус обновляется при возврате на вкладку. Плашка «Подключи напоминания» на главной и в плане показывается, если напоминания включены, а каналов нет; закрытие запоминается в `localStorage`.
- `POST /me/password` принимает `current_password` и `new_password`. Сервер подтверждает изменение и сообщает число завершённых других сеансов.
- `GET /me/sessions` возвращает даты создания и активности и флаг `current`. `POST /auth/logout-all` завершает сеансы и отвечает 204.
- `POST /me/data-deletion-request` отвечает 202 с `state` и `retain_until` и завершает все сеансы.

## Разборы и сообщения об ошибках

`GET /mock-exam/attempts/{id}/reviews?page=` доступен после завершения пробника. Сервер возвращает страницу разборов, исход ответа, ключ, объяснение и счётчик недоступных разборов.

`POST /complaints` принимает `item_ref` до 200 символов и `text` до 2000 символов, включающий выбранную причину. Лимит — пять отправок в сутки. `GET /complaints` возвращает свои записи в `items`. Статусы: `new`, `in_progress`, `fixed`, `rejected`. Если есть `reply`, он отображается в настройках.

## Client error reports

`POST /client-errors` accepts `{ visitor_id, errors }` (up to 10). Each record has bounded message/stack, page URL without query/fragment, commit SHA release, user_agent and ISO ts. Server returns 202 `{ accepted }`, redacts personal data and associates an optional cookie session. Browser batches five reports, deduplicates and limits to 20/minute; no reporting in development or tests. Request failures are dropped without retry/recursive reporting. Server deployment must precede this client.

Production browser check: after `pnpm build`, run `pnpm exec playwright test -c playwright.errors.config.ts`. Desktop/mobile tests intercept all API traffic and verify real global listeners, deduplication, sanitization and pagehide delivery without contacting the server.

## Отзывы учеников · 20.11.2026

`profile.school_number` сохраняет прежнее имя: номер или название школы до 120 символов; кириллица, латиница, цифры, пробелы, дефис, кавычки, № и точка. Фронт нормализует пробелы и отправляет строку. Это соответствует текущему серверному `ProfileIn`.

В новой версии банка чтение занимает 3000 с в полном пробнике и 480 с в коротком, общий максимум 6900/1140 с. Фронт берёт длительности из metadata и действующий дедлайн из snapshot, не умножает их локально. У уже начатых попыток сохраняется серверная версия расписания. Сначала требуется публикация обновлённого банка на сервере. Четвёртый вариант сравнения получает текст «Множество правильных ответов»; id «Г» и ключи сохраняются.

Завершение при потере сети записывается в IndexedDB вместе с точными версиями ответов и ключом идемпотентности; после восстановления связи повторяется автоматически. До ACK серверного завершения результат не показывается. Переход между разделами и приём ответов после дедлайна по-прежнему решает сервер. Новых API-методов нет.

### Правая панель пути

Панель читает `GET /learn/plan/today`, `GET /learn/forecast`, `GET /learn/mistakes`, `GET /learn/diagnostic/result` и `GET /learning/goals`. `GET /learn/me` даёт `daysUntilExam` и `dailyMinutes`, а `examDate` и `mainTargetScore` приходят из сохранённых целей.

В плане ключ элемента — `key`, состояния — `pending` и `done`. Числитель прогресса складывается из плановой длительности подтверждённых шагов, знаменатель — `plannedMinutes`. Короткие подписи подходят к известному необязательному `reasonCode`; без кода показывается длительность. `estimate.lower` и `estimate.upper` задают прогноз, а `focusUnits` привязывает рекомендации к программе. Ширина свыше 60 баллов скрывает численный прогноз. Ошибки группируются по известным предметам из `groups[].items[].unitSlug`, общий счётчик использует уникальные `itemId`.

Тренировка ошибок стартует через `POST /learn/mistakes/practice`, дополнительная разминка — через `POST /learn/practice/warmup`. Обновление данных после подтверждённого `finish` охватывает план, показатели, ошибки и прогноз. Все состояния и отличия от макета описаны в [отчёте о панели](reports/learning-path-rail.md).
