# API для фронтенда

Примеры ответов сняты с работающего приложения 08.11.2026 и сверены с кодом 10.11.2026. Машинное описание всех методов: [openapi.json](openapi.json) (можно открыть в [Swagger Editor](https://editor.swagger.io/) или сгенерировать по нему типы). В Swagger у каждого метода описаны ответы, поля, коды ошибок `error.code` с примерами и цепочки вызовов («Сценарии» в шапке): [раздел ниже](#swagger).

## Основы

| | |
|---|---|
| Адрес | `https://api.mental.kg`, все методы под `/api/v1` |
| Формат | JSON, время в ISO 8601 UTC |
| Разрешённые сайты | список `CORS_ORIGINS`, сейчас `https://mental.kg` и `https://www.mental.kg` |
| Заголовки из браузера | `Content-Type`, `X-Request-ID`, `X-Guest-Id`, `Idempotency-Key`, `X-Requested-With` |
| Размер запроса | до 64 КБ, больше: `413` |

Запросы из браузера обязательно с cookie:

```js
fetch("https://api.mental.kg/api/v1/me", { credentials: "include" });
```

## Кто делает запрос

| Кто | Как определяется | Как получить |
|---|---|---|
| **Пользователь** | cookie сессии `__Host-mental_session` (локально по http: `mental_session`) | вход или регистрация |
| **Гость** | та же cookie или заголовок `X-Guest-Id` | `POST /guest/start` или, с лендинга, `POST /trial/start` ([ниже](#телефон-перед-пробником)) |
| **Сотрудник** | вошедший пользователь с ролью `staff` | только отчёт `GET /analytics/report` |

Сначала проверяется cookie, потом заголовок. Cookie `HttpOnly`: из JavaScript её не прочитать. Живёт 14 дней.

**Гость.** `guest_id` сохраните в `localStorage` и отправляйте в каждом запросе. Так история сохранится в браузере, даже если cookie пропадёт.

```http
POST /api/v1/guest/start
→ 201 {"guest": true, "guest_id": "4c030a38-bb76-4e2d-827a-a6d4b79789de"}
```

При регистрации отправьте тот же `X-Guest-Id`: попытки гостя перейдут на новый аккаунт. При входе в существующий аккаунт переносятся завершённые попытки гостя (идущая только если у аккаунта нет своей идущей), подробности [ниже](#регистрация-и-вход).

## Swagger

Страницы с описанием методов и кнопкой «Try it out»:

| Что | Адрес |
|---|---|
| Swagger UI | `https://api.mental.kg/api/docs` |
| ReDoc (чтение) | `https://api.mental.kg/api/redoc` |
| Схема | `https://api.mental.kg/api/openapi.json` |

> [!WARNING]
Открывайте адрес как есть и вводите пароль в окне браузера. Со ссылкой вида `https://имя:пароль@api.mental.kg/...` Swagger не загрузит описание: браузер запрещает такие запросы.

> Это боевая база, тестовых окружений пока нет. Запросы из Swagger создают настоящие записи: аккаунты, попытки, жалобы. Не используйте чужие телефоны и данные.

**Как войти.** Пароль выдаёт владелец проекта (в документах и репозитории его нет). Браузер сам спросит имя и пароль: имя `mental`, пароль от владельца. Без него адреса отвечают `401`. Документация может быть выключена: тогда `404`.

**Запросы от пользователя.** Выполните `POST /api/v1/auth/login` прямо в Swagger. Cookie сессии браузер сохранит сам (Swagger открыт на том же адресе, что и API), следующие запросы пойдут от этого пользователя.

**Запросы от гостя.** Выполните `POST /api/v1/guest/start`, скопируйте `guest_id` из ответа, нажмите **Authorize**, вставьте его в поле `X-Guest-Id`. Значение сохраняется в браузере между перезагрузками.

Если «Try it out» на `POST` отвечает `403`, адреса `https://api.mental.kg` нет в `CORS_ORIGINS`: скажите владельцу ([configuration.md](configuration.md#документация-api-swagger)).

## Ошибки

Формат один для всех ошибок. Показывать пользователю можно `message`, в логике опирайтесь на `code`.

```json
{"error": {"code": "unauthorized", "message": "Нужен вход", "request_id": "9d77508b5f9c4d30a61e1b8edad4ba92"}}
```

`request_id` также приходит в заголовке `X-Request-ID`. Его удобно присылать при разборе сбоя. При неверных полях добавляется `details`:

```json
{"error": {"code": "validation_error", "message": "Некорректные данные", "request_id": "…",
  "details": [{"location": ["body", "option_id"], "type": "literal_error"}]}}
```

Общие для любого метода: `413 payload_too_large` (тело больше 64 КБ, у приёма событий учёта 16 КБ), `422 validation_error`, `429 rate_limited`, `500 internal_error` (пришлите `request_id`), `503 db_busy` / `rate_limit_unavailable` (сервис занят, повторить позже). У каждого метода в Swagger перечислены его коды с примерами.

| Статус | Код | Что делать |
|---|---|---|
| 400 | `flow_invalid` | токен шага (регистрация, сброс, согласие родителя) неверен, истёк (30 минут) или использован: начать поток заново |
| 400 | `code_invalid` | код неверен или истёк (5 минут, 5 попыток): показать «неверный код», предложить `POST /auth/resend` |
| 401 | `unauthorized` | нет входа (cookie или гость): показать вход |
| 401 | `invalid_credentials` | «неверный телефон (почта) или пароль» |
| 403 | `forbidden` | небезопасный запрос с сайта вне списка разрешённых; у отчёта учёта: нет роли `staff` |
| 403 | `study_access_denied` | только при включённом шаге родителя (`PARENT_CONSENT_REQUIRED=true`) |
| 403 | `PREMIUM_REQUIRED` | функция платного тарифа |
| 403 | `subscription_required` | только при `SUBSCRIPTION_ENFORCEMENT=true`: подписка (в том числе пробная) кончилась или её нет; показать экран подписки по `GET /subscription` |
| 404 | `ATTEMPT_NOT_FOUND` | попытки нет или она чужая |
| 404 | `consent_not_published`, `section_not_found`, `complaint_not_found` | нет действующего согласия, раздела банка или своей жалобы |
| 404 | `course_not_found`, `lesson_not_found` | нет курса или занятия с таким id: перечитать `GET /courses` или курс |
| 404 | `saved_target_not_found` | нечего сохранить: материала нет или его сняли с показа |
| 409 | `saved_limit_reached` | сохранено 500: удалить ненужное |
| 409 | `ANSWER_VERSION_CONFLICT` | неверный `sequence`, см. ниже: обновить снимок попытки |
| 409 | `ANSWERS_NOT_SYNCED` | сервер видит другие ответы: обновить снимок и повторить |
| 409 | `SECTION_NOT_ACTIVE`, `SECTION_INCOMPLETE` | раздел уже закрыт или отвечены не все вопросы |
| 409 | `ATTEMPT_NOT_COMPLETED` | итог появится после завершения |
| 404 | `practice_set_not_found`, `practice_attempt_not_found` | практика: нет набора; попытки нет или она чужая |
| 409 | `practice_set_unavailable`, `practice_already_answered`, `practice_attempt_finished`, `practice_incomplete`, `practice_not_finished` | практика: в наборе нет заданий; на вопрос уже ответили другим вариантом; тест завершён; есть вопросы без ответа; итог только после завершения |
| 409 | `IDEMPOTENCY_KEY_REUSED` | тот же ключ с другим телом запроса |
| 409 | `registration_failed` | телефон или почта заняты (один ответ для всех причин): предложить войти или восстановить пароль |
| 409 | `consent_not_required` | согласие родителя не нужно (только шаг родителя) |
| 410 | `ATTEMPT_CLOSED` | попытка закрыта |
| 422 | `validation_error` | неверное поле, место в `details[].location` |
| 422 | `invalid_phone`, `invalid_email`, `invalid_birth_date`, `invalid_parent_phone` | неверный телефон, почта, дата рождения, номер родителя |
| 422 | `current_password_invalid`, `password_unchanged` | смена пароля: текущий неверен; новый равен текущему |
| 422 | `password_too_short`, `password_too_long`, `password_too_common`, `password_edge_space`, `password_invalid_encoding` | пароль не прошёл правила |
| 422 | `consent_version_unknown`, `consent_required` | версия согласия не действует (перезагрузить `GET /legal/consent`) или обязательна |
| 422 | `practice_invalid_answer` | практика: вопроса нет в попытке, такого варианта нет или задание снято из банка |
| 422 | `LOCALE_UNAVAILABLE`, `VALIDATION_ERROR` | у пробника: язык не `ru-KG`; вопроса или дня плана нет (без `details`) |
| 422 | `promo_invalid`, `promo_duplicate`, `invalid_input`, `invalid_events` | промокод не действует; промокод указан дважды; текст, цена или формат промокода не прошли проверку; неверное тело событий учёта |
| 429 | `rate_limited` | подождать секунды из заголовка `Retry-After` |
| 429 | `code_resend_too_soon`, `complaint_rate_limited` | код чаще раза в минуту; больше 5 жалоб в сутки (есть `Retry-After`) |
| 503 | `recovery_unavailable` | восстановление пароля сейчас выключено |
| 503 | `EXAM_UNAVAILABLE`, `sms_unavailable`, `consent_text_unavailable`, `not_ready`, `busy` | сбой, повторить позже |
| 503 | `SERVICE_BUSY`, `db_busy` | база занята, повторить через `Retry-After` |

`details` у ошибок пробника это **объект**, не список: `{"current_answer": …}` у `ANSWER_VERSION_CONFLICT`, `{"question_ids": [...]}` у `ANSWERS_NOT_SYNCED`, `{"current_section_id": …}` у `SECTION_NOT_ACTIVE` (только у ответа, вопросов раздела и завершения раздела; у флажка и позиции `details` нет).

## Путь пробника

```mermaid
sequenceDiagram
    participant F as Фронт
    participant A as API
    opt Лендинг: форма с телефоном
        F->>A: POST /trial/start (имя, телефон, согласие)
        A-->>F: 201, guest_id и cookie
    end
    opt Без формы
        F->>A: POST /guest/start
        A-->>F: 201, guest_id и cookie
    end
    F->>A: GET /mock-exam/attempts/active
    A-->>F: attempt: null или открытая попытка
    F->>A: GET /mock-exam/exams
    A-->>F: варианты, разделы, регионы
    F->>A: POST /mock-exam/attempts (Idempotency-Key)
    A-->>F: 201, снимок попытки
    loop каждый раздел
        F->>A: GET .../sections/{раздел}/questions
        F->>A: PUT .../answers/{вопрос} (sequence)
    end
    F->>A: POST .../finish (Idempotency-Key)
    F->>A: GET .../result, /reviews, /plan
```

Гостя для пробника дают `POST /guest/start` или, если на лендинге есть форма с телефоном, `POST /trial/start` (он сам создаёт гостя): [раздел ниже](#телефон-перед-пробником). Вошедшему пользователю гость не нужен.

### Варианты

| `variant` | Вопросов | Время | Разделы: минут на каждый |
|---|---|---|---|
| `full` | 150 | 90 минут | 13 / 25 / 13 / 25 / 14 |
| `short` | 20 | 15 минут | 2 / 4 / 2 / 4 / 3 |

Разделы всегда в одном порядке: `math_compare`, `math_choice`, `verbal`, `reading`, `grammar`.

### Начать

Ученик с cookie сессии передаёт только `locale` и `variant`, без `profile` и
без `X-Guest-Id`. Сервер берёт имя и телефон из аккаунта владельца. Школа и регион
переносятся из его последней попытки, если они были указаны; иначе остаются `null`.
У аккаунта, зарегистрированного по почте, телефон также может быть `null`.
Действующие ограничения доступа и согласия аккаунта сохраняются.
ФИО и полный телефон не возвращаются в снимке попытки.

Гость передаёт полную анкету, как в примере ниже. Без `profile` получает
`422 PROFILE_REQUIRED`. Переданный явно `profile` остаётся совместимым с прежними клиентами.
Повтор запроса без анкеты с тем же ключом возвращает тот же ответ, даже если профиль
аккаунта после первого запроса изменился.

```http
POST /api/v1/mock-exam/attempts
Idempotency-Key: 7f0c0b1e-… (новый UUID на каждую операцию)
X-Guest-Id: 4c030a38-…

{
  "locale": "ru-KG",
  "variant": "short",
  "profile": {"full_name": "Айбек Асанов", "phone": "+996700000001", "school_number": "1", "region": "bishkek"}
}
```

`school_number` — школа: **номер или название** (с 19.11.2026; раньше только номер из 1-5 цифр, такие значения по-прежнему принимаются). Строка до 120 знаков (считается вместе с пробелами, до нормализации): буквы кириллицы (включая ң, ө, ү) и латиницы, цифры, пробел, дефис, кавычки `" « » ' ’ “ ” „`, знак `№`, точка. Сервер обрезает пробелы по краям и схлопывает повторные пробелы, в снимке вернётся уже нормализованное значение. Пустая строка, длиннее 120 знаков, переносы строк, табуляция и другие управляющие символы, `<>`, скобки, `;`, эмодзи, другие алфавиты и число вместо строки (`57` без кавычек) дают `422 validation_error`. Имя поля не менялось. Примеры: `"57"`, `"Школа-гимназия №5"`, `"Лицей \"Билим\""`, `"Лицей «Билим»"`, `"School No. 12"`.

`region`: `chuy`, `osh`, `jalal-abad`, `naryn`, `talas`, `issyk-kul`, `batken`, `bishkek`. Язык пока только `ru-KG`. Если открытая попытка уже есть, вернётся она, даже другого варианта: сверьте поле `variant`.

Ответ `201`, снимок попытки (сокращено):

```json
{
  "id": "4b554954-e06b-441f-b0a7-b11368419643",
  "variant": "short",
  "status": "in_progress",
  "revision": 1,
  "server_now": "2026-11-08T08:06:19.913+00:00",
  "current_section_id": "math_compare",
  "sections": [
    {"id": "math_compare", "status": "active", "deadline_at": "2026-11-08T08:08:19.913+00:00",
     "answered_count": 0, "can_complete_early": false},
    {"id": "math_choice", "status": "locked", "deadline_at": null, "answered_count": 0, "can_complete_early": false}
  ],
  "answers": {},
  "flags": {},
  "navigation": {"question_id": "math_compare-04", "sequence": 1},
  "profile": {"phone": "+996******001", "school_number": "1", "region": "bishkek"}
}
```

### Таймер

Время считает **сервер**. Показывайте остаток как `deadline_at − server_now`, а не по часам устройства. Когда срок вышел, сервер сам закрывает раздел и открывает следующий. После перезагрузки страницы восстановите всё через `GET /mock-exam/attempts/active`.

### Вопросы

`GET /mock-exam/attempts/{id}/sections/{раздел}/questions`. Правильных ответов в ответе нет. Формулы приходят в LaTeX (`$x^2$`). Лимит: 30 запросов за 10 минут, поэтому кешируйте вопросы раздела.

```json
{
  "section_id": "math_compare",
  "questions": [{
    "id": "math_compare-04",
    "type": "quantitative_comparison",
    "stem": "Сравните величины в колонках А и Б.",
    "condition": "x > 0",
    "column_a": "$x^2$",
    "column_b": "$x$",
    "topic": "Алгебра",
    "options": [{"id": "А", "text": "Величина в колонке А больше"}]
  }],
  "passages": []
}
```

### Ответ, флажок, позиция: поле `sequence`

Это счётчик версии. Он защищает от гонок и повторов, когда открыто несколько вкладок или пропала сеть.

| Запрос | Счётчик | Первое значение |
|---|---|---|
| `PUT .../answers/{вопрос}` | свой у ответа на каждый вопрос | `1` |
| `PUT .../flags/{вопрос}` | свой у флажка на каждый вопрос | `1` |
| `PUT .../navigation` | один на попытку | текущее значение из снимка + 1, то есть обычно `2` |

Правило: новое значение = текущее + 1. Повтор того же значения с теми же данными безопасен. Иначе `409 ANSWER_VERSION_CONFLICT`, и в `details` приходит текущее значение. Тогда возьмите его или обновите снимок.

```http
PUT /api/v1/mock-exam/attempts/{id}/answers/math_compare-04
{"option_id": "А", "sequence": 1}

→ 200
{"attempt_id": "4b554954-…", "question_id": "math_compare-04",
 "accepted": {"option_id": "А", "sequence": 1, "accepted_at": "…"},
 "attempt_revision": 2, "current_section_id": "math_compare",
 "answered_count": 1, "can_complete_early": false, "server_now": "…"}
```

`option_id` пишется **кириллицей**: `А`, `Б`, `В`, `Г`, `Д`.

### Завершить

| Метод | Когда |
|---|---|
| `POST .../sections/{раздел}/complete` | досрочно, когда `can_complete_early: true` (отвечены все вопросы раздела) |
| `POST .../finish` | вся попытка |

`complete` отвечает `{"operation_id": "…", "attempt": <снимок попытки>}` (следующий раздел уже открыт). Оба требуют новый `Idempotency-Key`. В теле передайте версии ответов в виде «вопрос → `sequence`»: для `complete` только вопросы этого раздела, для `finish` все ответы попытки. Лишние вопросы или расхождение с сервером дают `409 ANSWERS_NOT_SYNCED`, в `details.question_ids` указано, какие именно. Весь путь на коротком варианте пройден из браузера со страницы mental.kg 08.11.2026.

```http
POST /api/v1/mock-exam/attempts/{id}/finish
{"expected_answer_versions": {"math_compare-04": 1}}

→ 200 {"operation_id": "…", "attempt_id": "…", "status": "completed", "result_version": 1}
```

### Итог, разбор, план

```json
// GET .../result
{
  "score": {"points": 0, "maximum_points": 245, "official": false, "score_kind": "training_estimate",
            "disclaimer": "Приблизительная оценка для тренировки. Не официальный балл ОРТ."},
  "summary": {"total": 20, "correct": 0, "incorrect": 1, "skipped": 19, "percent": 0, "duration_sec": 0},
  "sections": [{"section_id": "math_compare", "title": "Математика · сравнение величин",
                "total": 4, "correct": 2, "incorrect": 2, "skipped": 0, "percent": 50,
                "part_id": "math", "started_at": "…", "completed_at": "…", "completion_reason": "early",
                "duration_sec": 120, "spent_sec": 110, "timed_out": false,
                "points_estimate": 24.5, "maximum_points": 49.0, "points_share_percent": 100}],
  "parts": [{"part_id": "math", "title": "Математика", "section_ids": ["math_compare", "math_choice"],
             "total": 8, "correct": 2, "incorrect": 2, "skipped": 4, "percent": 25,
             "points_estimate": 24.5, "maximum_points": 98.0, "points_share_percent": 100}],
  "skills_preview": [{"topic_id": "math_compare-3a8b21889510", "topic": "Алгебра", "section_id": "math_compare",
                      "total": 2, "correct": 0, "incorrect": 2, "skipped": 0, "percent": 0, "sample_sufficient": false}],
  "skills": null,
  "history": [{"attempt_id": "…", "completed_at": "…", "correct": 0, "total": 20, "percent": 0,
               "comparison_eligible": false, "reason": "repeated_content"}],
  "timing": {"available": true, "reason": "approximate_answer_moments", "method": "answer_moments",
             "approximate": true, "note": "Примерно — по моментам ответов, время просмотра не хранится. …",
             "overall": {"answered": 4, "median_sec": 25, "mean_sec": 25},
             "sections": [{"section_id": "math_compare", "answered": 4, "median_sec": 25, "mean_sec": 25}]},
  "answer_changes": {"available": true, "changes": 2, "questions_changed": 2, "directions_locked": true,
                     "correct_to_incorrect": null, "incorrect_to_correct": null, "incorrect_to_incorrect": null},
  "flagged": {"flagged": 2, "correct": 1, "incorrect": 1, "skipped": 0},
  "questions": [{"number": 1, "question_id": "math_compare-04", "section_id": "math_compare",
                 "section_position": 1, "outcome": "correct", "flagged": false}],
  "ort_comparison": {"approximate": true, "official_scale": false, "reference_year": 2025,
                     "mean_points": 127.2, "standard_deviation": 31.1, "participants": 57458,
                     "points": 25, "difference": -102.2, "position": "below", "z_score": -3.29,
                     "percentile_approx": 1,
                     "note": "Примерно; наш балл не официальная шкала ОРТ; среднее ОРТ 2025 …",
                     "source": "ЦООМО, отчёт «Результаты ОРТ 2025», стр. 23, таблица 4: https://testing.kg/media/Report_ORT_2025_ru.pdf"},
  "access": {"access_level": "free", "capabilities": {"reviews.full": false, "…": false}, "expires_at": null, "upgrade_url": null, "server_now": "…"}
}
```

(Здесь показаны не все поля: есть ещё `attempt_id`, `exam_id`, `exam_version`, `result_version`, `completed_at`, `server_now`.) `skills` приходит только с платным правом `skills.full`, иначе `null`.

Подробности итога (с 12.11.2026, старые поля не менялись, только добавлены новые):

- `sections[]`: время раздела (`started_at`, `completed_at`, `spent_sec` из `duration_sec`, `timed_out` — закончился по таймеру, `completion_reason`: `early` / `timeout` / `exam_finished`; у раздела, до которого не дошли, `started_at` и `spent_sec` = null) и доля балла (`points_estimate` из `maximum_points`, `points_share_percent` — доля в набранном балле). Баллы раздела неофициальные, сумма по разделам может отличаться от `score.points` на округление.
- `parts`: итог по трём частям ОРТ (`math`, `verbal_logic`, `grammar`). `null` у версий пробника, импортированных до 12.11.2026: у них частей в базе нет, опубликованные версии на месте не меняются.
- `timing`: примерное время на вопрос, медиана и среднее по разделам и в целом. Время просмотра не хранится, интервал считается от начала раздела (или от предыдущего первого ответа) до первого ответа на вопрос. Показывайте `timing.note` рядом с цифрами. `available: false` при `reason` = `no_answers` (ответов нет) или `no_journal` (попытка до 03.11.2026). До 12.11.2026 было всегда `{"available": false, "reason": "not_collected"}`.
- `answer_changes`: сколько раз меняли ответ (`changes`) и у скольких вопросов (`questions_changed`). Направления («верно → неверно» и обратно) только с правом `reviews.full`, иначе `directions_locked: true` и три поля `null`: вместе с памятью ученика о прошлом ответе они выдают правильный вариант.
- `flagged`: сколько вопросов было отмечено «вернуться позже» и чем они кончились.
- `questions`: сетка «верно / неверно / пропуск» по всем вопросам, бесплатно (решение владельца 12.11.2026). В клетке номер, раздел, `outcome` и флажок; вариантов (выбранного и правильного) и объяснения нет, они в `.../reviews`.
- `ort_comparison`: примерное положение относительно среднего ОРТ 2025 (127,2, отклонение 31,1; ЦООМО, отчёт 2025, стр. 23, таблица 4, https://testing.kg/media/Report_ORT_2025_ru.pdf). `difference` — «выше среднего на X» (меньше нуля — ниже), `percentile_approx` — примерный процентиль по нормальному приближению (от 1 до 99). Обязательно показывайте `ort_comparison.note`: наш балл не официальная шкала ОРТ.

Показывайте `disclaimer` рядом с баллом: балл неофициальный.

- `GET .../reviews?outcome=&section_id=&topic_id=&page=&page_size=`: разбор с правильным ответом и шагами решения. Бесплатно доступны 8 вопросов (`accessible_total`), остальные в `locked_count`.
- `GET .../plan`: план на 7 дней, бесплатно 1 день (`locked_day_count`). `PUT .../plan/days/{day}` отмечает день, с `sequence`.
- `GET /mock-exam/entitlements`: что доступно в текущем тарифе. У вошедшего ученика с действующей подпиской (в том числе пробной 7 дней) — `premium`, у гостя и после конца подписки — `free`; от блокировки по подписке не зависит ([ниже](#подписка-и-пробный-период)).

## Регистрация и вход

Новый поток лендинга сначала сохраняет анкету через `PUT /consultation`, затем передаёт её `consultation_id` в `register/complete`. Сервер привязывает анкету и диагностику и задаёт цели обучения. Контракт и порядок выпуска: [Консультация](consultation.md).

Режим кодов задают настройки сервера: `PHONE_VERIFICATION_REQUIRED` и `EMAIL_VERIFICATION_REQUIRED` (по умолчанию в коде `true`). В режиме **без кодов** шаг `verify` пропускается (код не проверяется, но метод вызвать нужно), а сброс пароля для этого канала закрыт (`503 recovery_unavailable`). 08.11.2026 боевой сервер работал без кодов; какой режим сейчас, в коде не видно (не проверено), спросите владельца. Закладывайте экран ввода кода: режим временный.

```mermaid
flowchart TD
    S[POST /auth/register/start<br/>телефон и дата рождения] --> M{Режим кодов?}
    M -- да --> V[POST /auth/register/verify<br/>код из 6 цифр]
    M -- нет --> C
    V --> C[POST /auth/register/complete<br/>пароль, профиль, consent_version]
    C --> O[201, cookie сессии, можно учиться]
```

```http
POST /api/v1/auth/register/start
{"phone": "+996700123456", "birth_date": "2008-05-01"}
→ 202 {"registration_token": "NZgdS_…", "code_expires_in": 300, "verification_required": true}

POST /api/v1/auth/register/complete
{"token": "NZgdS_…", "password": "…", "name": "Айбек", "grade": 11, "goal": "Поступить в вуз",
 "subjects": ["math"], "consent_version": "…"}
→ 201 {"account_status": "active", "study_access": true}
```

`verification_required` в ответе `register/start` говорит, нужен ли код для выбранного способа (телефон и почта настраиваются отдельно). `true` — код отправлен, дальше `register/verify`. `false` — режим без кодов: поток уже подтверждён, сразу `register/complete` с тем же токеном (`verify` тоже примет любой код, но не нужен).

Ошибки `register/start`: `422 invalid_phone` или `invalid_email` (формат), `422 invalid_birth_date` (дата в будущем или раньше 1900), `429 rate_limited`, `503 sms_unavailable` (только телефон). Ошибки `register/verify`: `400 flow_invalid` (токен), `400 code_invalid` (код). Ошибки `register/complete`: `400 flow_invalid`, `422 password_*`, `422 consent_version_unknown`, `409 registration_failed`.

`subjects`: `math`, `physics`, `chemistry`, `biology`, `geography`, `history_kg`, `russian_language`, `kyrgyz_language`, `english`, `literature`. `consent_version` обязательна и должна быть **действующей**: той, что вернул `GET /legal/consent`. Версия без галочки (поле не передано), неизвестная, устаревшая и ещё не вступившая в силу даёт `422` (`validation_error` для пустого поля, `consent_version_unknown` для остальных). То же правило у `POST /auth/parent-consent/confirm`.

### Регистрация, вход и восстановление по почте

Рядом с телефоном работает почта: в `register/start`, `login` и `password/reset/start` передаётся **ровно одно** из полей `phone` или `email` (оба сразу или ни одного даёт `422`). Остальные шаги (`verify`, `complete`, `resend`, `password/reset/verify|complete`) одинаковы для обоих способов: клиент ведёт поток по токену.

```http
POST /api/v1/auth/register/start
{"email": "aibek@example.com", "birth_date": "2008-05-01"}
→ 202 {"registration_token": "NZgdS_…", "code_expires_in": 300, "verification_required": true}

POST /api/v1/auth/login
{"email": "aibek@example.com", "password": "…"}
→ 200 {"account_status": "active", "study_access": true, "role": "student"}
```

- Адрес приводится к нижнему регистру и без пробелов по краям; принимаются только латинские адреса. Неверный формат: `422 invalid_email` («Проверьте адрес почты»).
- Код (6 цифр, 5 минут) приходит письмом через Resend: тема «Код Mental: 123456» для регистрации и «Код для сброса пароля Mental» для восстановления. Письмо уходит в фоне: ответ `202` одинаков для занятого и свободного адреса и не ждёт провайдера. Лимиты те же, что у телефона.
- Занятая почта при `register/complete`: тот же `409 registration_failed`, что и у телефона.
- Вход: ошибка по неверной почте и по неверному паролю одинакова (`401 invalid_credentials`, «Неверная почта или пароль»).
- `GET /me` возвращает `"email": "a***@example.com"` (маска) рядом с `phone`; у аккаунта по телефону `email` равен `null`, у аккаунта по почте `phone` равен `null`.
- Нет ключа Resend (вне `local`): `register/start` по почте всё равно отвечает `202`, а письмо не уходит (сбой виден только в логе сервера). Режим `EMAIL_VERIFICATION_REQUIRED=false` пропускает код при регистрации и закрывает сброс пароля по почте (`503 recovery_unavailable`).
- Согласие родителя (`parent-consent`) остаётся по телефону родителя.

### Сброс пароля

Работает по телефону и по почте, только в режиме с кодами (иначе `503 recovery_unavailable`).

```http
POST /api/v1/auth/password/reset/start
{"email": "aibek@example.com"}                      (или {"phone": "+996700123456"})
→ 202 {"reset_token": "6wxtzb…", "code_expires_in": 300}

POST /api/v1/auth/password/reset/verify
{"token": "6wxtzb…", "code": "123456"}
→ 200 {"status": "verified"}

POST /api/v1/auth/password/reset/complete
{"token": "6wxtzb…", "password": "новый пароль"}
→ 200 {"status": "password_changed"}
```

Ответ `start` одинаков для любого получателя, код уходит только владельцу открытого аккаунта. Неверный код и несуществующий поток дают один и тот же `400 code_invalid`. После `complete` все сессии аккаунта завершаются: нужен новый вход. Новый пароль проверяется теми же правилами (`422 password_*`).

### Согласие родителя

Только при `PARENT_CONSENT_REQUIRED=true`: ученик младше 14 лет после регистрации получает `account_status: "pending_parent_consent"` и `study_access: false`, а пробник отвечает `403 study_access_denied`. Вошедший ученик вызывает `POST /auth/parent-consent/start` (`{"parent_phone": "+996…"}`, код уходит родителю) и `POST /auth/parent-consent/confirm` (`token` = `consent_token`, `code`, `consent_version`) → `{"status": "active", "study_access": true}`. Не пришёл код: `POST /auth/resend` с тем же токеном. Если согласие не требуется: `409 consent_not_required`.

### Согласие гостя

`POST /guest/start` принимает необязательное тело `{"consent_version": "2026-11-08"}`. Без тела (или с `{}`) старт работает как раньше. Если версия передана, она проверяется как при регистрации: только действующая (`GET /legal/consent`), иначе `422 consent_version_unknown`, гость не создаётся и cookie не выдаётся. Версия и момент сохраняются у гостя.

Позже согласие гостя станет обязательным настройкой `GUEST_CONSENT_REQUIRED=true`: тогда старт без `consent_version` получит `422 consent_required`. Сейчас настройка выключена, фронтенду достаточно начать отправлять поле заранее.

### Текст согласия

Перед регистрацией и перед согласием родителя фронт запрашивает действующий текст и показывает его рядом с галочкой. Ручка публичная (вход не нужен), лимит 60 запросов в минуту с адреса.

```http
GET /api/v1/legal/consent
→ 200 {"version": "2026-11-08", "text": "# Согласие на обработку персональных данных\n…",
       "stored_outside_kg": true, "effective_from": "2026-11-08", "text_sha256": "2afec55a…"}
```

- `text` — Markdown. `text_sha256` — SHA-256 байтов этого текста (UTF-8), по нему можно проверить, что показан именно он.
- `version` отправляется обратно в `consent_version` при регистрации и согласии родителя.
- Действующая версия одна: самая свежая из уже вступивших в силу (`effective_from` не позже сегодняшней даты в Бишкеке). Когда выйдет новая, старая перестанет приниматься: после выкладки новой версии открытая форма с прежней версией получит `422 consent_version_unknown`, форму надо перезагрузить.
- Нет действующей версии: `404 consent_not_published`. Текст на сервере не совпал с записанным хешем: `503 consent_text_unavailable` (повторите позже).

```http
POST /api/v1/auth/login
{"phone": "+996700123456", "password": "…"}
→ 200 {"account_status": "active", "study_access": true, "role": "student"}

GET /api/v1/me
→ 200 {"name": "Айбек", "phone": "+996******456", "grade": 11, "goal": "Поступить в вуз",
       "subjects": ["math"], "role": "student", "account_status": "active", "study_access": true}
```

Телефон и почта в ответах скрыты маской. Сообщение об ошибке входа одинаковое для неверного пароля и несуществующего номера (или адреса).

Как при регистрации, вход переносит на аккаунт попытки гостя этого браузера: гость из cookie-сессии и из заголовка `X-Guest-Id`. Идущая гостевая попытка переходит, только если у аккаунта нет своей идущей; завершённые переходят всегда. Если перенос не удался, вход всё равно проходит, попытки остаются у гостя.

## Телефон перед пробником

На лендинге перед пробным тестом ученик вводит имя и телефон. Один вызов `POST /api/v1/trial/start` сохраняет заявку, передаёт её менеджеру в CRM и сам создаёт гостя (как `POST /guest/start`: cookie и `guest_id`). Дальше пробник идёт обычным путём с `X-Guest-Id`. Полная инструкция для фронтенда (поля формы, тексты ошибок, этапы в CRM): [frontend/trial-start.md](frontend/trial-start.md). Здесь только суть, сверенная с кодом.

```http
POST /api/v1/trial/start
{"name": "Айбек", "phone": "+996 700 123 456", "grade": 11, "consent_version": "2026-11-08-2",
 "utm": {"source": "instagram"}, "page_url": "https://mental.kg/", "visitor_id": "4c030a38-…"}

→ 201 {"lead_id": "6f0f5d0e-…", "guest": true, "guest_id": "4c030a38-bb76-4e2d-827a-a6d4b79789de"}
```

- Обязательны `name` (от 2 знаков, буквы, пробел, дефис, апостроф), `phone` (номер Кыргызстана; пробелы и скобки сервер уберёт) и `consent_version` (действующая из `GET /legal/consent`). Необязательны `grade` (1-11), `utm`, `page_url`, `referrer`, `visitor_id` (тот же анонимный id, что в событиях учёта). Лишние поля дают `422`.
- `guest_id` сохраните в `localStorage` и шлите в `X-Guest-Id`. Запрос с `credentials: "include"`. Если ученик уже вошёл, будет `"guest": false, "guest_id": null`, пробник идёт по его cookie.
- Ответ одинаков для нового и для уже известного номера; повтор того же номера в течение 24 часов (настройка `TRIAL_DEDUP_HOURS`) новую заявку не создаёт.
- Ошибки: `422 invalid_phone`, `422 consent_version_unknown`, `422 validation_error`, `429 rate_limited` (60 запросов в час с адреса, 5 в час на номер), `403 forbidden` (чужой сайт), `503 db_busy` / `rate_limit_unavailable`.
- Этапы («оставил номер», «начал», «закончил с баллом», «бросил» через 3 часа без завершения, «зарегистрировался») бекенд отмечает сам. Для «зарегистрировался» при `register/complete` шлите тот же `X-Guest-Id`.
- Браузерное событие учёта `trial_form_open` (показали форму) и `trial_test_click` (нажали «Пробный тест») шлёт фронтенд; `trial_lead_created`, `trial_started`, `trial_finished`, `trial_abandoned`, `trial_registered` пишет сервер, браузеру они запрещены.

## CRM: события подписок

Платформа сама сообщает CRM о подписке ученика: фронтенду делать ничего не нужно. Модуль `subscriptions_crm` читает историю подписки (`subscription_event`) и шлёт события фоновым циклом API тем же клиентом, ключом и правилами повторов, что заявки пробника. Ответ ученику ничего не ждёт.

| Событие CRM (`type`) | Откуда на платформе |
|---|---|
| `student.registered` | запись истории `trial_started` (регистрация, выдача 7 дней; и обратное заполнение при выкладке) |
| `subscription.trial_ending` | подписка `trialing`, до `period_end` меньше `CRM_TRIAL_ENDING_HOURS` (48 ч); одно событие на один конец периода |
| `subscription.activated` | `activated` (оплата, промокод, поддержка) |
| `subscription.renewed` | `extended` (тот же план продлён) |
| `subscription.canceled` | `canceled` |
| `subscription.expired` | `expired` (пишет `python -m mental.maintenance`) |
| `student.anonymized` | обезличивание аккаунта (обработчик в `modules/integration.py`) |

Запрос: `PUT {CRM_URL}/api/service/platform-events/{eventId}`, заголовок `X-Service-Key: CRM_LEADS_KEY`. Тело и правила приёма — в репозитории CRM, `docs/API.md`, раздел 1б. Кратко:

- `eventId` — UUID события, постоянный: повтор после сбоя идёт с тем же `eventId`, CRM отвечает `200 duplicate`.
- `sequence` — номер в очереди `subscriptions_crm_event` (растёт). События одного ученика уходят строго по порядку (следующее ждёт, пока не уйдёт предыдущее); CRM вдобавок не даёт опоздавшему событию откатить статус.
- `student`: `externalId` (id аккаунта), `registeredAt`, `grade`, `isMinor` (младше 14), `trialLeadIds` (заявки пробника этого ученика, по ним CRM находит контакт без новых данных) и `contact`.
- `contact` (имя, телефон, почта) уходит только при `CRM_STUDENT_CONTACTS=true`, ученику 14+ и пока аккаунт открыт (нет запроса на удаление). По умолчанию выключено: текст согласия платформы о передаче в CRM и звонках ничего не говорит, решение за владельцем. Контакт расшифровывается в момент отправки, в очереди личных данных нет.
- `subscription`: `externalId` (сейчас = id аккаунта: подписка одна на ученика), `status`, `source`, `plan` (`null` для пробного), `startedAt`, `endsAt`, `canceledAt`, `amount` строкой (`"1500.00"`) и `currency: "KGS"`, если в записи истории есть сумма.
- Ответы CRM: `2xx` — отправлено; сеть, `5xx`, `408`, `429` — повтор с паузой от 30 секунд до часа, до 30 попыток; `401`, `403`, `404` — ошибка ключа или адреса, повтор раз в час без предела; `409`, `422` — окончательный отказ (`failed`). В журнал пишется только тип сбоя.
- Сбор берёт историю за 30 дней (`HORIZON`): после выкладки CRM получит всех уже зарегистрированных.

Настройки: `CRM_SUBSCRIPTIONS_SYNC` (выключатель), `CRM_STUDENT_CONTACTS`, `CRM_TRIAL_ENDING_HOURS`, частота — `TRIAL_SYNC_INTERVAL_SECONDS` (см. [configuration.md](configuration.md)).

## Учёт

### `POST /api/v1/analytics/events`: события лендинга и занятий

Публичный метод, вход не нужен. Посетитель анонимный: `visitor_id` это UUID, который клиент создаёт сам и хранит в браузере. Личные данные и тексты сообщений не отправляйте.

```http
POST /api/v1/analytics/events
{"visitor_id": "4c030a38-bb76-4e2d-827a-a6d4b79789de", "source": "landing",
 "events": [{"name": "start_preparation", "props": {"utm_source": "instagram", "placement": "hero"}},
            {"name": "page_view", "props": {"path": "/"}}]}

→ 202 {"accepted": 2, "rejected": 0}
```

| Поле | Правило |
|---|---|
| `source` | `landing`, `tutor` или `platform` |
| `events` | от 1 до 20 событий за запрос |
| `events[].name` | `a-z`, цифры и `_`, 2-40 знаков, с буквы; сохраняются только имена из таблицы ниже |
| `events[].value` | число от -1e9 до 1e9, необязательно |
| `events[].props` | до 14 пар «ключ: строка» |

Белый список имён (по `source`):

| `source` | Принимаются имена |
|---|---|
| `landing` | `page_view`, `start_preparation`, `trial_test_click`, `trial_form_open`, `diagnostic_click`, `select_plan`, `select_program`, `select_subject`, `consultation_open`, `consultation_sent`, `custom_plan_click` |
| `tutor` | `open`, `talk_start`, `talk_end`, `voice_on`, `voice_off`, `listen`, `restart`, `pay_view`, `pay_click` |
| `platform` | События `tutor` и `page_view`, `diagnostic_start`, `diagnostic_finish`, `result_cta_click`, `paywall_view`, `promo_apply`, `trial_banner_click`, `lesson_start`, `lesson_finish`, `practice_start`, `practice_finish`, `plan_task_open`, `saved_add`, `complaint_sent`, `password_reset_start`, `password_reset_done` |

Для `platform` также сохраняются `variant`, `reason` и `plan`. В отчёте `paywall_view` показывает открытие страницы подписки, а `pay_click` фиксирует следующий шаг к оформлению. Факт оплаты определяется сервером.

Что **не сохраняется**: событие не из белого списка своего `source` (это не ошибка: оно считается в `rejected`, старая версия сайта не ломается); ключи `props` вне списка `path`, `src`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `placement`, `item_id`, `lang`, `referrer_host` (отбрасываются молча); значение `props` длиннее 200 знаков (обрезается). Серверные факты (задача выдана, ответ, подсказка, расход ИИ, этапы пробника) браузер прислать не может.

Тело можно слать как `application/json` или как `text/plain`: так работает `navigator.sendBeacon` с другого домена без предварительного запроса CORS (`navigator.sendBeacon(url, JSON.stringify(body))`). Лимит 120 запросов в минуту с адреса, тело до 16 КБ (`413 payload_too_large`). Неверный формат: `422 invalid_events`.

### `GET /api/v1/analytics/report`: отчёт (только сотрудники)

Нужен вход пользователя с ролью `staff`: без входа `401 unauthorized`, с другой ролью `403 forbidden`. Параметр `days` (1-90, по умолчанию 30): в отчёт попадают посетители, впервые пришедшие за последние `days` суток. Лимит 30 запросов в минуту с адреса. Сутки считаются по Бишкеку, «ушёл» значит 2 и больше суток без событий.

В ответе: `now`, `period_days`, `visitors`, `active_today`, `gone` и списки `funnel` (шаги воронки: от захода до оплаты, включая шаги пробника «Оставил номер», «Начал», «Закончил»), `retention` (возврат на 1, 2, 3 и 7-й день по когортам), `left` (где ушли), `topics` (темы задач), `daily` (по дням), `sources` (источники по меткам), `money` (расход на ИИ в долларах), `people` (анонимные посетители, не больше 500). Поля каждого списка описаны в Swagger.

### Служебные методы для CRM: `/api/v1/internal/analytics/*`

Связь сервер-сервер, в публичный Swagger не входит. Заголовок `X-Service-Key: <CRM_SERVICE_KEY>` (тот же ключ, что у `/internal/commerce`). Без ключа на платформе маршрутов нет (`404`), неверный ключ — `403 forbidden`. Лимит 60 запросов в минуту с адреса. Ответы с `Cache-Control: no-store`. Полный контракт с примерами: `docs/ANALYTICS.md` в репозитории CRM.

- `GET /overview?date_from=ГГГГ-ММ-ДД&date_to=ГГГГ-ММ-ДД` (по умолчанию 30 дней по Бишкеку, не больше 366; иначе `422 validation_error`): воронка лендинга по одному `visitor_id`, регистрации, посетители и активные по дням, DAU/WAU, источники, удержание D1/D7 по неделям регистрации, вторая воронка «регистрация → первый пробник → закончил → пробная неделя → оплата» (оплата `null`, пока не было ни одной оплаты), подписки (пробные за период, оплаты и выручка, конверсия пробная → оплата с порогом 5, статусы на сейчас; причины изменений и номера платежей не уходят), пробники (начато, закончено, брошено, средний балл, разделы, где бросили), «Мой план» (задания по дням из `learning_completion`), практика (попытки, ответы, доля верных по предметам), уроки (`null`, пока платформа не записывает прохождение урока), цели, список того, чего данных пока нет. Только агрегаты. **Попытка — только с ответом** (с 12.11): пробник или практика, где нет ни одного ответа (открыл и ушёл, закончил пустым), не входит ни в одну цифру — ни в сводку, ни в воронку регистрации, ни в строку и карточку человека; в активность (DAU, «последняя активность») открытие по-прежнему входит. Воронка лендинга считает этапы заявки пробника (как их видит отдел продаж) и не менялась. **Порог малых групп 5:** средние и доли по группе меньше 5 человек не отдаются (`null`, `suppressed: true`), мелкие источники сливаются в «Другие».
- `GET /people?kind=all|user|guest&limit=50&offset=0`: ученики и гости поштучно (решение владельца 11.11), без порога. Гость, вошедший в аккаунт, склеен с аккаунтом. Сотрудники не показываются.
- `GET /people/{user|guest}/{id}`: карточка — попытки с баллами по разделам, «Мой план», выполненные задания плана, попытки практики (верно из скольких), цели, этапы заявки пробника, история. Каждое открытие пишется в аудит (`crm_person_viewed`, цель `user` или `guest`).

О человеке уходит только: имя, телефон и почта маской (как в `/me`), класс, статус, отметка «до 14 лет», цифры занятий. Дата рождения, анкета пробника (ФИО, школа), ответы на задания и разборы практики, номер и имя из заявки пробника не уходят. У обезличенного аккаунта имени и контактов нет.

## Мой план

Экран «Мой план»: задания ученика по дням (теория, практика, проверка), статусы и сроки. Формат повторяет заглушку фронтенда (`/__study-plan` в mental_platform_front), фронтенду достаточно сменить адрес на `/api/v1/study-plan`. Только вошедший ученик с доступом к занятиям (`401 unauthorized`, `403 study_access_denied`).

- `GET /api/v1/study-plan` → `{"revision": 0, "today": "2026-11-12", "units": [{"id", "title", "subject"}], "tasks": [{"id", "title", "unitId", "subject", "kind": "theory|exercise|quiz", "minutes", "due": "ГГГГ-ММ-ДД", "status", "body", "theory": [{"title", "body", "scene", "stage", "labels"}], "questions": [{"id", "prompt", "options": [{"id", "text"}]}]}]}`. Первое открытие фиксирует день отсчёта: `due` = этот день + номер дня задания. `today` по Бишкеку. Верные варианты не помечены.
- `POST /api/v1/study-plan` `{"revision": 0, "taskId": "plan-fraction-practice", "answers": {"quarter": "b", "thirds": "c"}}` → `{"plan": {...}, "complete": true, "feedback": [{"questionId", "correct", "explanation", "explanationKind", "mistake", "solution"}]}` (разбор — как в `/check`, под выбранный вариант). Ответ на каждый вопрос задания, вариант из списка; у теории `answers` = `{}`, задание отмечается пройденным. Иначе `422 plan_invalid_answers`.
- Статус: всё верно → `proficient` (у `quiz` — `mastered`), часть верно → `familiar`, ничего → `attempted`, не начато → `new`. Статус только растёт.
- `revision`: версия, которую видел ученик; после ответа +1. Старая версия (другая вкладка, повторная отправка) → `409 plan_version_conflict`, план не меняется: перечитайте `GET` и отправьте снова.
- **С 12.11 (ветка figures-input): вопрос «вписать ответ».** У вопроса поля `kind` (`choice` — варианты, как раньше; `input` — поле MathLive, `options: []`) и `inputFormat` (у `input`: `{"kind", "variables", "tolerance"}`, у `choice` — `null`). Ответ на `input` в `answers`/`answer` — объект `{"latex", "mathjson"}` или строка LaTeX; в разборе добавлено `understood` (как сервер понял ввод; у `choice` — `null`), `explanationKind: "option"` — вписанное совпало с типичной ошибкой. Неразборчивый ввод — `422 math_input_invalid`, ничего не записывается. Сейчас все вопросы плана — `choice`. Задания с `input` не попадают в `homework` сводки `GET /learning`. Подробно: [frontend/figures-and-input.md](frontend/figures-and-input.md).
- `POST /api/v1/study-plan/check` `{"taskId", "questionId", "answer"}` → `{"questionId", "correct", "explanation", "explanationKind": "option|general", "mistake", "solution", "understood"}`: проверка одного выбранного варианта без записи. `explanation` — разбор **выбранного** варианта: у неверного варианта со своим объяснением — почему так получается (`explanationKind: "option"`, ярлык ошибки в `mistake`, например `half_instead_of_quarter`); иначе общий разбор (`"general"`, `mistake: null`). Общий разбор всегда в `solution`. Поля `explanationKind`, `mistake`, `solution` добавлены 12.11, `explanation` остался на месте: фронтенду ничего менять не обязательно, показать `solution` под объяснением ошибки — по желанию. Неверные id → `422 plan_invalid_answers`.
- Персональные задания (с 14.11, [study-plan.md](study-plan.md)): тот же формат, необязательные поля `reason` (почему задание в плане), `skillId`, `step` (`basics|learn|practice|test|review`), `firstTry` (`{correct, total}` первых попыток). У персонального задания `/check` записывает ответ в оценку навыков. Прежние поля и правила не менялись.
- `GET /api/v1/study-plan/topics` — темы курсов плана и их состояние (`untested|locked|available|in_progress|mastered`), текущий шаг, неоткрытые основы, дата повтора. Экрану плана не нужен.
- `GET /api/v1/progress/skills?course=` — оценка навыков ([knowledge.md](knowledge.md)).

Лимиты: чтение 120, запись и проверка 60 запросов в минуту с адреса.

## Настройки

Экран «Настройки» собирается из методов профиля и одного нового ресурса настроек. Нужен вход (cookie). Ничего из этого не отправляет SMS или письма.

| Блок экрана | Метод |
|---|---|
| Имя, класс, цель, предметы | `GET /me`, `PATCH /me` (как раньше) |
| Язык, цель на день, звук, уведомления | `GET /me/settings`, `PATCH /me/settings` |
| Смена пароля | `POST /me/password` |
| Устройства, выйти везде | `GET /me/sessions`, `POST /auth/logout-all` |
| Согласия, удалить данные | `GET /me/consents`, `POST /me/data-deletion-request` |
| Забыли пароль | выход и `POST /auth/password/reset/start` (только в режиме с кодами) |

```http
GET /api/v1/me/settings
→ 200 {"language": "ru", "daily_goal_minutes": 15, "reminders": false, "reminder_time": "18:00",
       "weekly_report": false, "new_courses": false, "sound": true, "updated_at": null}

PATCH /api/v1/me/settings
{"reminders": true, "reminder_time": "19:30"}
→ 200 {…все поля…, "reminders": true, "reminder_time": "19:30", "updated_at": "2026-11-12T08:30:00+00:00"}
```

- `language`: `ru` или `ky`, только язык интерфейса (пробник и задания от него не зависят). `daily_goal_minutes`: 10, 15 или 20. `reminder_time`: `ЧЧ:ММ` по Бишкеку.
- `reminders`, `weekly_report`, `new_courses` пока **только сохраняются**: сервер ничего не отправляет. По умолчанию выключены, `sound` включён.
- Пока ученик ничего не менял, приходят значения по умолчанию и `updated_at: null`; чтение ничего не записывает.
- `PATCH` меняет только переданные поля (переключатель можно сохранять сразу при нажатии, две вкладки с разными полями не мешают друг другу). `{}` ничего не меняет. `null` или неизвестное поле: `422 validation_error`.
- Работает и для ученика, ждущего согласия родителя (это не занятия). Лимиты: чтение 120, запись 60 в минуту с адреса.

```http
POST /api/v1/me/password
{"current_password": "…", "new_password": "…"}
→ 200 {"status": "password_changed", "other_sessions_ended": 2}
```

- Текущий вход остаётся, входы на других устройствах завершаются (`other_sessions_ended`). Действие пишется в журнал (`password_changed` / `password_change_failed`).
- Новый пароль по правилам регистрации (`422 password_*`) и не равен текущему (`422 password_unchanged`). Неверный текущий: `422 current_password_invalid` (не `401`: сессия жива, показывайте ошибку у поля).
- Лимиты: 5 неудачных попыток за 15 минут на аккаунт (успешная смена попытку не тратит), 30 запросов за 15 минут с адреса; оба `429 rate_limited`, у первого `Retry-After: 900`.

## Сохранённые

Закладки ученика: вопрос из банка, пробника или «Моего плана», задание плана или урок. Хранится только ссылка, в ответе только подписи для карточки: условий, вариантов, ключей и разборов здесь нет. Только вошедший ученик с доступом к занятиям (`401 unauthorized`, `403 study_access_denied`).

| `kind` | `id` | Проверка при сохранении |
|---|---|---|
| `bank_item` | id задания банка, `an_antonym-1000001` | задание есть и проверено (`verified`) |
| `exam_question` | `question_id` пробника, `math_compare-04` | вопрос есть в опубликованной версии |
| `plan_task` | `taskId` «Моего плана», `plan-fraction-practice` или `practice.variable_expr.1` | демонстрационное задание или своё персональное, которое сейчас в плане |
| `plan_question` | вопрос персонального задания — `<taskId>:<questionId>`, `practice.variable_expr.1:q4`; вопрос демонстрационного — его `questionId`, `quarter` | вопрос есть в задании плана ученика (у персонального ещё и задание банка не сняли с показа) |
| `lesson` | id занятия курса, `math-percent` | занятие есть в курсе (`GET /courses/{id}`) |

`id`: латиница, цифры и `_ . : -`, до 120 знаков, с буквы или цифры; иначе `422`.

```http
PUT /api/v1/saved/bank_item/an_antonym-1000001
→ 201 {"kind": "bank_item", "id": "an_antonym-1000001", "saved_at": "2026-11-12T08:30:00+00:00",
       "title": "Антонимы", "subject": "analogies", "section": "analogies", "parent_id": null,
       "available": true}
   (повтор: 200 и та же запись, saved_at прежний)

GET /api/v1/saved?kind=bank_item&page=1&page_size=20
→ 200 {"items": [ … ], "total": 1, "page": 1, "page_size": 20, "used": 7, "limit": 500}

DELETE /api/v1/saved/bank_item/an_antonym-1000001
→ 204 (и тогда, когда сохранено не было)
```

- **Вопрос персонального задания плана (с 19.11.2026):** `questionId` у персональных заданий — `q1…q6` в каждом задании, сам по себе он неоднозначен. Фронтенд шлёт `{taskId}:{questionId}` из `GET /study-plan` (`tasks[].id` и `tasks[].questions[].id`): `PUT /api/v1/saved/plan_question/practice.variable_expr.1:q4`; тем же `id` и убирает (`DELETE`). Голый `q4` даёт `404 saved_target_not_found`, как и раньше. Вопросы демонстрационных заданий (`plan-…`) по-прежнему сохраняются по одному `questionId`. `title` вопроса персонального задания — условие задания банка, `parent_id` — `taskId`. Задание ушло из плана — сохранённое остаётся в списке с `available: false`.
- Список новые первыми. `total`: сколько под фильтром `kind`; `used` и `limit`: сколько сохранено всего и предел.
- `title`: тема задания банка или вопроса пробника, название задания плана, условие вопроса плана, название занятия курса. `parent_id` у `plan_question`: задание плана, где этот вопрос (открыть его в `GET /study-plan`); у `lesson` — id курса, `section` — урок (у итогового теста `null`). Урок, сохранённый до 12.11 с несуществующим id, в списке виден с `available: false`.
- `available: false`: материал сняли с показа после сохранения; карточку можно показать серой с кнопкой «Убрать».
- Нечего сохранить (нет такого, снято с показа, черновик): `404 saved_target_not_found`. Предел 500 на ученика: новое сверх него даёт `409 saved_limit_reached`, уже сохранённое повторно сохранить можно.
- У вопроса пробника сознательно нет условия, только тема и раздел: иначе по id можно было бы прочитать вопросы ещё не открытого раздела.
- Лимиты: чтение 120, сохранение и удаление вместе 60 запросов в минуту с адреса.
## Цели ученика

Экран целей: желаемый балл основного ОРТ, цели по дополнительным предметам, дата экзамена и время в день. Всё необязательно: без даты и времени план показывает приоритетные занятия без обещания успеть к сроку. Только вошедший ученик с доступом к занятиям (`401 unauthorized`, `403 study_access_denied`).

- `GET /api/v1/learning/goals` → `{"revision": 1, "mainTargetScore": 200, "mainTargetScoreRange": null, "subjectTargets": {"physics": 80, "chemistry": 70}, "examDate": "2027-05-20", "dailyMinutes": 45, "updatedAt": "2026-11-12T18:30:00Z", "notice": "Целевой балл — твоё желание и ориентир для плана, а не гарантия результата. …"}`. Целей ещё нет: числовые и датированные поля, включая `mainTargetScoreRange`, равны `null`, `subjectTargets` = `{}`, `revision` = 0. `mainTargetScoreRange` — выбранный диапазон `110`, `130_150`, `150_180` или `180_plus`; `mainTargetScore` хранит его верхнюю границу.
- `PUT /api/v1/learning/goals` `{"revision": 0, "mainTargetScore": 180, "mainTargetScoreRange": "150_180", "subjectTargets": {"physics": 80}, "examDate": "2027-05-20", "dailyMinutes": 45}` → то же, что `GET`, с новой `revision`. Замена целиком: обязательные поля передаются явно; незаданные значения — `null` (у предметов `{}`). Если диапазон задан, основной балл должен равняться его верхней границе.
- Границы: балл ОРТ 110–245, балл предмета 0–100 (шкала предметных тестов будет уточнена), время 5–180 минут, коды предметов как в профиле (`subjects` в `/me`). Иначе `422 validation_error`. Дата экзамена раньше сегодняшнего дня по Бишкеку → `422 goals_invalid_date` (уже сохранённую прошедшую дату можно прислать как есть, чтобы поменять остальное).
- `revision`: старая версия (другая вкладка) → `409 goals_version_conflict`, цели не меняются: перечитайте `GET` и сохраните снова. Повтор тех же значений — `200` без новой версии.

Лимиты: чтение 120, запись 30 запросов в минуту с адреса.

## Курсы

Курс → уроки (`units`, группы 4–8 близких тем) → занятия (`lessons`) → навыки карты тем. Вид занятия `kind`: `lesson` (одна тема), `check` (проверка в конце каждого урока), `final` (итоговый тест после всех уроков). Порядок не нарушает зависимостей: основы темы идут раньше неё. Содержание — файлы в репозитории (`src/mental/modules/courses/content/`), собираются из карты тем скриптом `scripts/build_course_math.py`. Только вошедший ученик с доступом к занятиям (`401 unauthorized`, `403 study_access_denied`). Ответы на вопросы занятия принимает `POST /learning/activities/complete` (`kind: lesson`), пройденные занятия видны в истории и прогрессе обучения; в самих ответах курсов отметки «пройдено» пока нет.

- `GET /api/v1/courses` → `{"items": [{"id": "math-main", "subject": "math", "title": "Математика основного ОРТ", "unitCount": 16, "lessonCount": 127, "published": false}]}`. `published`: у всех занятий есть тексты; неопубликованный курс тоже открывается.
- `GET /api/v1/courses/{course_id}` → `{"id", "subject", "title", "published", "units": [{"id": "math-unit-decimal_conversion", "title": "Проценты, пропорции и степени", "area": "арифметика", "lessons": [{"id": "math-percent", "kind": "lesson", "title": "Проценты", "minutes": 15, "skills": [{"id": "percent", "name": "Проценты"}], "ready": false, "questionsPlanned": 6, "questionsAvailable": 6}, ..., {"id": "math-check-decimal_conversion", "kind": "check", ...}]}], "final": {"id": "math-main-final", "kind": "final", ...}}`. Вопросов здесь нет. `ready`: есть тексты (у `check` и `final` всегда `true`). `questionsAvailable`: сколько вопросов занятие получит из банка сейчас, не больше `questionsPlanned`; `0` — заданий по темам нет. Нет курса: `404 course_not_found`.
- `GET /api/v1/lessons/{lesson_id}` → `{"id", "kind", "title", "minutes", "courseId", "unitId" (у final `null`), "ready", "concept", "example": {"problem", "steps": [], "answer"}, "try": {"problem", "hint", "answerFormat"}, "pitfall", "skills": [{"id", "name", "what", "requires": [{"id", "name", "why"}]}], "questionsPlanned", "questionsAvailable", "questions": [{"id", "section", "topic", "difficulty", "stem", "columnA", "columnB", "passageId", "options": [{"id": "А", "text"}], "answerKind", "answerFormat", "figure"}], "passages": [{"id", "kind", "title", "paragraphs", "textA", "textB", "attribution"}]}`. Тексты `null`, пока не написаны. У «сделай сам» (`try`) верного ответа нет: его проверяет сервер (ниже). Нет занятия: `404 lesson_not_found`.
- **С 12.11 (ветка figures-input):** `questions[].figure` — рисунок к заданию (формат v1 для Mafs, `null` — без рисунка); `questions[].answerKind` — `null` (выбрать вариант) или `"input"` (вписать: `options: []`, `answerFormat`; ответ в `/learning/activities/complete` объектом `{latex, mathjson}`). Заданий `input` в банке пока нет. Подробно: [frontend/figures-and-input.md](frontend/figures-and-input.md).
- `POST /api/v1/lessons/{lesson_id}/try` `{"latex": "7(x+1)", "mathjson": [...]}` (нужен хотя бы один; если оба — проверяется LaTeX) → `{"correct", "understood": "7·(x + 1)", "explanationKind": "correct|mistake|hint", "explanation", "mistake", "answer", "wrongAttempts"}`. Проверка «сделай сам» на сервере: число в любой записи (0,5 = 1/2), выражение с точностью до равносильности (2x + 2 = 2(x + 1)), «x = 4» — как 4. Неверно — объяснение совпавшей типичной ошибки или подсказка занятия; `answer` (текст ответа) при верном ответе или после 2 неверных попыток (`wrongAttempts`, неразборчивый ввод не считается); сервер хранит только счётчик попыток. `try.answerFormat` — вид поля (`{"kind": "number|fraction|decimal|expression", "variables", "tolerance"}`), `null` — ответ составной, сервер не проверяет (`404 lesson_try_unavailable`); проверяются 73 из 110. Неразборчивый ввод — `422 math_input_invalid` (текст для ученика в `message`). Лимит 60 в минуту.
- Ответы на вопросы занятия: `POST /api/v1/learning/activities/complete` с `kind: "lesson"` (раздел «Обучение»). Прохождение записывается: история, минуты, `lessonsCompleted` в прогрессе, CRM.
- Вопросы: из банка по темам навыков занятия, только проверенные, **без ответа и разбора**, от лёгких к трудным, темы по очереди. Число: `lesson` 6 (сложность 1–4), `check` 8 (2–5), `final` 30 (2–5). Набор одинаков для ученика и занятия при каждом открытии и на другом устройстве, пока банк не меняется; у другого ученика свой. Заданий по темам нет — `questions: []`, `questionsAvailable: 0`, это не ошибка.
- **Чтение (курс `reading-main`, с 12.11 опубликован).** Вопросы к тексту, поэтому занятие берёт вопросы одного текста целиком, а не по вопросу из разных: `lesson` — один текст, 6 вопросов (остаются сначала вопросы темы занятия: с 13.11 у текста кроме 8 вопросов ядра есть дополнительные вопросы для уроков, и у каждого навыка текста, как правило, 4 вопроса — урок получает не меньше 4 вопросов своей темы); `check` — один текст, 8 вопросов; пара (14 вопросов) достаётся занятию, только если без неё нельзя (сравнение двух текстов) или отдельные тексты ученик уже видел; `final` — блок как на ОРТ: два отдельных текста и пара, только вопросы ядра, 8 + 8 + 14 = 30. Вопросы идут по текстам и внутри текста в его порядке (не «от лёгких к трудным»). Первыми берутся тексты, которые ученик в этом курсе ещё не видел: на 23 текста банка повтор начинается с 24-го занятия. Набор детерминирован, как у остальных занятий. Сами тексты — в `passages` того же ответа: только тексты выданных вопросов, в порядке вопросов; пара — один элемент `kind: "paired_views"` с `textA` и `textB`; у остальных разделов `passages: []`. Форма текста — как у `GET /practice/attempts/{id}/passages` (см. «Практика», «Чтение»): абзацы показывать раздельно и по порядку, вопрос рядом с текстом по `passageId`. Ответов и разборов в текстах нет. Ответы — тем же `POST /learning/activities/complete` (`kind: "lesson"`).

```json
GET /api/v1/lessons/reading-rd_main_idea
{
  "id": "reading-rd_main_idea", "kind": "lesson", "courseId": "reading-main", "...": "...",
  "questionsPlanned": 6, "questionsAvailable": 6,
  "questions": [{"id": "rd-first-concert-1", "section": "reading", "topic": "Чтение: главная мысль", "passageId": "rd-first-concert", "stem": "…", "options": [{"id": "А", "text": "…"}], "...": "..."}],
  "passages": [{"id": "rd-first-concert", "kind": "standalone", "title": "…", "paragraphs": ["…", "…"], "textA": null, "textB": null, "attribution": null}]
}
```

Лимит: 120 запросов в минуту с адреса.
## Практика

Раздел «Практика»: короткие тесты (до 6 вопросов) по предметам из **проверенных** заданий банка. Только вошедший ученик с доступом к занятиям (`401 unauthorized`, `403 study_access_denied`). Поля в camelCase, как в `entities/learning` фронтенда.

- `GET /api/v1/practice/sets` → `{"sets": [{"id": "math-practice", "subjectId": "math", "title": "Тренировка: математика", "group": "main", "minutes": 6, "questionCount": 6, "available": true, "activeAttemptId": null, "lastResult": null}]}`. `group`: `main` — основной ОРТ (`math`, `analogies`, `reading`, `grammar`, id предметов как во фронтенде), `subject` — предметные тесты (`math_subject`, `physics`, `chemistry`, `biology`). `available: false` — в банке нет проверенных заданий разделов набора или отключена `PRACTICE_READING_ENABLED` для чтения. `lastResult` — `{attemptId, correct, total, finishedAt}` последней завершённой попытки.
- `POST /api/v1/practice/sets/{setId}/attempts` → `201` новая попытка или `200` уже открытая: `{"id", "setId", "subjectId", "title", "minutes", "number", "status": "active", "startedAt", "finishedAt": null, "questions": [{"id": "pct_basic-1000003", "position": 1, "topic", "prompt", "stem", "columnA", "columnB", "options": [{"id": "А", "text": "12"}], "figure": null, "review": null}], "progress": {"answered": 0, "correct": 0, "total": 6}, "result": null}`. Вопросы закреплены за попыткой (зерно: ученик + набор + номер попытки): обновление страницы, вторая вкладка и повторный запрос дают те же вопросы, следующая попытка — другие. `prompt` — условие одной строкой (у сравнения величин колонки дописаны в конце), `stem`, `columnA`, `columnB` — по отдельности. `figure` (с 12.11) — рисунок к заданию для Mafs, `null` — без рисунка ([frontend/figures-and-input.md](frontend/figures-and-input.md)). Ключей и разборов нет. Задания «вписать ответ» практика не выдаёт. Сложность (с 21.11) адаптивная и ведётся алгоритмом отдельно по каждому разделу, ученик её не выбирает: у ученика в разделе непрерывный уровень, после каждого ответа он сдвигается, а задания набора подбираются так, чтобы верных было около 70% — смесь соседних уровней банка без скачков; нет заданий нужного уровня — этот же раздел добирает ближайшими, длина набора и чередование разделов те же; у наборов чтения выбор прежний. Подробно — `GET /api/v1/practice/difficulty` ниже и [study-plan.md](study-plan.md), «Сложность заданий». Формат ответа не менялся. Нет набора — `404 practice_set_not_found`, нет заданий — `409 practice_set_unavailable`.
- `GET /api/v1/practice/attempts/{id}` → тот же снимок; у отвеченных вопросов `review`, у завершённой попытки `result`. Чужая попытка — `404 practice_attempt_not_found`.
- `POST /api/v1/practice/attempts/{id}/answers` `{"questionId": "pct_basic-1000003", "optionId": "Б"}` → `{"questionId", "review": {"selectedOptionId": "Б", "correct": false, "correctOptionId": "А", "correctText": "10", "explanation": "...", "explanationKind": "option", "mistake": "percent_of_wrong_base", "solution": "..."}, "progress": {"answered": 1, "correct": 0, "total": 6}}`. Ответ окончательный, разбор приходит сразу. `explanation` — объяснение именно выбранного варианта, если оно есть в банке (`explanationKind: "option"`), иначе общий разбор (`"solution"`). Повтор того же варианта — тот же ответ; другой вариант — `409 practice_already_answered`; завершённая попытка — `409 practice_attempt_finished`; вопрос не из попытки или нет такой буквы — `422 practice_invalid_answer`.
- `POST /api/v1/practice/attempts/{id}/finish` → `{"attemptId", "setId", "correct": 4, "total": 6, "completed": true, "finishedAt", "explanations": [{"questionId", "correct", "correctOptionId", "explanation"}]}` (поля `correct`, `total`, `completed`, `explanations` — как `ActivityCompletion` фронтенда). Нужен ответ на каждый вопрос (`409 practice_incomplete`). Повтор — тот же итог. Задание, снятое из банка после начала, из попытки выпадает и в итог не входит. Тренировка в балл ОРТ не пересчитывается.
- `GET /api/v1/practice/attempts/{id}/result` → итог завершённой попытки, идущая — `409 practice_not_finished`.
- `GET /api/v1/practice/attempts/{id}/passages` → тексты для чтения к вопросам попытки (см. «Чтение»). Чужая попытка — `404 practice_attempt_not_found`.
- `GET /api/v1/practice/difficulty` (с 21.11, только показ) → `{"sections": [{"section": "analogies", "title": "Аналогии", "level": 3.4, "ability": 4.1, "answered": 27, "reason": "Сейчас задания около уровня 3,4 из 5 — подстраиваются под твои ответы"}, …]}` — по разделу на элемент: `math_compare`, `math_choice`, `analogies`, `grammar_ru`, `math_subject`, `physics`, `chemistry`, `biology` (чтения нет). Переключателя нет: уровень ведёт алгоритм. `level` — около какого уровня (1–5, до десятых) сейчас подбираются задания (их ученик решает примерно в 70% случаев), `ability` — оценка уровня ученика (задания этого уровня — 50/50), `answered` — сколько ответов раздела учтено, `reason` — подпись простыми словами. `ability` — от 1 до 5,65. Старт — задания около 3,0, при цели основного ОРТ от 190 — около 3,8. Учитываются ответы практики и первые попытки в занятиях и «Моём плане»; повтор той же отправки уровень не сдвигает. Все поля есть всегда, `null` нет.

**Чтение.** Три набора, время по норме ОРТ — 2 минуты на вопрос: `reading-practice` — один отдельный текст (не пара) и все 8 вопросов его ядра по порядку, 16 минут; `reading-pair-practice` — два связанных текста (пара) и все 14 вопросов её ядра по порядку, 28 минут; `reading-exam-practice` — блок как на ОРТ: 2 отдельных текста и пара связанных, вопросы ядра каждого целиком (8 + 8 + 14 = 30), 60 минут, тексты выбираются по зерну попытки без повторов, порядок: два отдельных, затем пара. Дополнительные вопросы текста (для уроков курса, банк `params.extra`) наборы практики не выдают. Наборы открыты по умолчанию и требуют проверенных текстов подходящего вида; их можно временно отключить через `PRACTICE_READING_ENABLED=false` ([configuration.md](configuration.md#практика-чтения)). Текст запрашивается отдельно через `GET /practice/attempts/{id}/passages`, снимок попытки (`questions[]`) не меняется.

```json
GET /api/v1/practice/attempts/{id}/passages
{
  "attemptId": "…",
  "passages": [
    {
      "id": "rd-sky-color",
      "kind": "standalone",
      "title": "Почему небо голубое",
      "paragraphs": ["Ребёнок, который спрашивает…", "Солнечный свет кажется нам белым…"],
      "textA": null,
      "textB": null,
      "attribution": null
    }
  ],
  "questions": [{"questionId": "rd-sky-color-1", "passageId": "rd-sky-color"}]
}
```

- `kind`: `standalone` — один текст, абзацы в `paragraphs` (`textA`, `textB` = null); `paired_views` — два связанных текста о том же с разных точек зрения: `textA` и `textB` вида `{"title": "Текст 1. …", "paragraphs": [...]}`, `paragraphs` = null. Вопросы к паре прямо называют текст («в тексте 1», «авторы обоих текстов»).
- `attribution` — у отрывков классики подпись под текстом («А. П. Чехов, «Степь» (1888), отрывок»), иначе null. В отрывке пропуск обозначен «<…>».
- Вопросы ссылаются на абзацы по номеру («во втором абзаце»): абзацы показывать раздельно и по порядку; номера строк не нужны.
- У `reading-pair-practice` в `passages` один текст вида `paired_views` (два текста в `textA` и `textB`), вопросы к обоим идут подряд.
- У блока `reading-exam-practice` в `passages` три текста; вопросы одного текста идут подряд, показывать текст рядом с его вопросами (по `passageId`), при смене текста — следующий.
- `questions[]` идёт в том же порядке, что `questions` снимка; `passageId: null` — вопрос без текста (у всех наборов, кроме чтения, `passages` пустой).
- Как показать (предложение): текст слева или сверху, прокручивается отдельно, вопрос — рядом; на телефоне текст сворачивается кнопкой «Текст». Разбор ответа как у других наборов (`review.explanation` — почему выбранный вариант неверен/верен).

Наборы с текстом не попадают в `GET /learning` (`practice`): в формате фронтенда `entities/learning` нет места для текста.

Лимиты: чтение 120, ответы и завершение 60, начало теста 30 запросов в минуту с адреса.

Сводка `GET /learning` (модуль learning) берёт наборы основного ОРТ отсюда же, но ничего не создаёт: вопросы открытой попытки, а если её нет — вопросы следующей попытки (выбор детерминирован). Завершение через `POST /learning/activities/complete` проверяет открытую попытку, а если её нет — создаёт попытку ровно с этими вопросами (до 12.11 сводка сама начинала тест по каждому набору).

## Обучение

Платформа ученика: главная, домашние задания и «Мой прогресс». Первые три метода повторяют контракт фронтенда `entities/learning` (zod-схемы и заглушка `src/app/mocks/learning-handlers.ts` в mental_platform_front), фронтенд зовёт их от `VITE_API_URL` = `https://api.mental.kg/api/v1`. Только вошедший ученик с доступом к занятиям (`401 unauthorized`, `403 study_access_denied`). POST и PUT с чужого сайта → `403 forbidden`. Дни — по Бишкеку.

- `GET /api/v1/learning` → `{"profile": {"name", "grade": "9|10|11|graduate", "targetScore", "dailyMinutes", "phone"}, "subjects": [{"id": "math|analogies|reading|grammar", "name"}], "lessons": [], "homework": [{"id", "subjectId", "title", "minutes", "questions": [{"id", "prompt", "options": [{"id", "text"}]}], "description", "dueDate": "ГГГГ-ММ-ДД", "completed"}], "practice": [{"id": "math-practice", "subjectId", "title", "minutes", "questions"}], "history": [{"id": "homework:plan-fraction-practice", "kind", "title", "subjectId", "correct", "total", "completedAt": "2026-11-12T18:30:00.000Z", "minutes"}], "lastTest": {"score", "maxScore": 245, "sections": [{"subjectId", "correct", "total"}]}, "activity": [{"date", "minutes"}]}`.
  - Профиль — из аккаунта, телефон маской. Класс вне 9–11 или не указан → `"11"`. `targetScore` и `dailyMinutes` — `mainTargetScore` и `dailyMinutes` из целей (`/learning/goals`); не заданы — 110 и 30 по умолчанию.
  - `homework` — задания «Моего плана» с вопросами: срок = день первого открытия плана + день задания, `completed` — задание уже отвечено (в плане или здесь). `practice` — наборы практики основного ОРТ (модуль practice), где в банке есть проверенные задания: вопросы открытой попытки, а если её нет — вопросы следующей попытки. **Сводка попыток не создаёт** (с 12.11; раньше первое открытие начинало тест по каждому набору): попытка начинается ответом через `/learning/activities/complete`. Формат прежний, `id` набора и `questions` есть всегда. `lessons` пустой: занятия курсов открываются через `/courses` и `/lessons/{id}`. Сводка записывает только день отсчёта «Моего плана» при первом открытии (как `GET /study-plan`) и, с 21.11, показанные вопросы наборов практики (чтобы отправка приняла их и после сдвига уровня).
  - `history` — одна запись на занятие (`kind:itemId`), у практики — последняя попытка набора. Только занятия с вопросами (пробников и теории здесь нет: схема фронтенда их не принимает).
  - `lastTest` — последний завершённый пробник (две части математики сложены, `verbal` = `analogies`). Пробников нет — `{"score": 0, "maxScore": 245, "sections": []}` (поле обязательно в схеме фронтенда).
  - `activity` — 7 дней, сегодня последним. Минуты — **реальное время занятий** (с 12.11), см. «Как считаются минуты» ниже.
- `PUT /api/v1/learning/profile` `{"name": "Айдана", "grade": "11", "targetScore": 200, "dailyMinutes": 30}` → профиль после сохранения. Имя и класс пишутся в аккаунт (`graduate` в аккаунт не записать — класс не меняется), балл и минуты — в цели ученика той же транзакцией: версия целей текущая, предметы и дата экзамена не меняются, правка видна в `GET /learning/goals`. Лишние поля → `422 validation_error`.
- `POST /api/v1/learning/activities/complete` `{"kind": "homework", "itemId": "plan-fraction-practice", "answers": {"quarter": "b", "thirds": "c"}}` → `{"correct": 2, "total": 2, "completed": true, "explanations": [{"questionId", "correctOptionId", "explanation"}]}`. `homework`: ответ поднимает статус задания в «Моём плане» (как `POST /study-plan`, версия плана + 1); первое завершение фиксирует дату и минуты, повтор заменяет только результат. `practice` (`itemId` = id набора): ответы на вопросы открытой попытки и её завершение; открытой нет — ответы на вопросы, которые показала сводка, попытка создаётся сейчас (с 21.11 сводка запоминает показанные вопросы, поэтому они принимаются, даже если уровень ученика сдвинулся до отправки и выбор стал другим). Повтор тех же ответов (двойной клик) — тот же итог. `lesson` (`itemId` = id занятия курса, с 12.11): ответы на вопросы из `GET /lessons/{id}`; разбор — объяснение выбранного варианта из банка, нет его — общий разбор; первое завершение фиксирует дату, повтор заменяет результат; занятие без вопросов → 404; у вопроса с `answerKind: "input"` (с 12.11) значение — вписанный ответ `{"latex", "mathjson"}` или строка LaTeX, неверно и совпало с неверным вариантом генератора — объяснение этой ошибки, неразборчиво — `422 math_input_invalid`. В `homework` разбор тоже под выбранный вариант (как в «Моём плане»). Нет занятия → `404 learning_activity_not_found`; не на каждый вопрос или вариант не из списка → `422 learning_answers_required`.
- `GET /api/v1/learning/progress` → `{"today", "dailyMinutes", "goalsSet": false, "todayMinutes", "streak": {"current", "best", "activeToday"}, "activity": [{"date", "minutes", "activities", "goalReached"}], "accuracy": {"correct", "total", "percent"}, "subjects": [{"id", "name", "lessonsCompleted", "lessonsTotal", "activitiesCompleted", "correct", "total", "percent"}], "lastTest": {...} | null}`. Формат бекенда: своей схемы у этих блоков во фронтенде нет. Серия — дни занятий подряд; сегодня ещё не занимался — считается до вчера. День занятий — день, когда ученик что-то делал: ответы в практике и пробнике (и в незаконченных), задания плана, занятия курсов; открытая и брошенная попытка днём занятий не считается. `activities` — сколько занятий и пробников завершено впервые в этот день. `lessonsCompleted`/`lessonsTotal` — пройдено занятий курсов предмета / всего занятий в курсах предмета (с 12.11; раньше всегда 0). `percent` = null, если вопросов не было.
- `GET /api/v1/learning/history?kind=homework&subjectId=math&limit=20&offset=0` → `{"items": [<как history>], "total", "nextOffset": 20 | null}`. Каждая попытка практики — своя запись (`practice:<набор>:<попытка>`), занятия курсов — `lesson:<id занятия>`.
  - Без `include` формат прежний (фронтенд проверяет его строгой схемой): только занятия с вопросами, `kind` из `homework|lesson|practice`, `subjectId` есть, `total` > 0.
  - **С 12.11:** `include=exam` добавляет завершённые пробники: `{"id": "exam:<попытка>", "kind": "exam", "title": "<название варианта>", "subjectId": null, "correct", "total" (все вопросы варианта), "completedAt", "minutes"}`. `include=theory` добавляет теорию «Моего плана»: `kind: "homework"`, `correct: 0`, `total: 0`. Можно оба: `?include=exam&include=theory`. `kind=exam` — только пробники (и без `include`). Фильтр `subjectId` пробники не показывает.
  - **Для фронтенда:** чтобы история показывала всё сделанное (приёмка 11.11: после пробника и теории история была пустой), нужно звать `?include=exam&include=theory` и в `learningHistorySchema` разрешить `kind: "exam"`, `subjectId: null` и `total: 0`. Пока этого нет, старый запрос без `include` работает как раньше.

Как считаются минуты (с 12.11, `activity`, `todayMinutes`, `minutes` в истории). Раньше пробник засчитывался длительностью по таймеру (краткий 15 минут, полный 90), практика и задания — заданной длительностью; приёмка 11.11 насчитала 18 минут за ~4 минуты занятий. Теперь — реальное время по отметкам действий ученика: ответы в практике и пробнике, начало и конец раздела, завершение теста, сдача задания плана или занятия курса. Засчитывается время от предыдущего действия (любого занятия) до текущего, но не больше 5 минут на шаг: открыл тест и ушёл на час — засчитано 5 минут. Начало теста и завершение по таймеру — не действия: время до них не идёт. Задание, урок или набор, сданные одной отправкой, — не больше заданной длительности (сколько ученик думал до отправки, сервер не видит). Две вкладки одновременно не удваивают минуты. Минуты дня и занятия округляются вверх, у занятия не меньше 1. Таблица `learning_completion.minutes` по-прежнему хранит заданную длительность: из неё считает CRM.

Лимиты: чтение 120, запись 60 запросов в минуту с адреса.

## Обучение v2

Все методы ниже находятся под `/api/v1/learn`. Список, путь, юнит и библиотека требуют учётную запись ученика с доступом к занятиям.

| Запрос | Результат |
|---|---|
| `GET /api/v1/learn/subjects` | `items` с предметами, персонажами, оценкой и количеством закрытых юнитов |
| `GET /api/v1/learn/subjects/math/path` | `version`, предмет и секции с опубликованными юнитами. Например, у `math-u01` ключ анимации `pi_u01` |
| `GET /api/v1/learn/units/math-u01` | Состояние юнита, текущий и следующий шаги, доступные для ученика основы |
| `GET /api/v1/learn/library/reading` | Источники и опубликованная теория; если у юнита нет теории программы, отдаёт объяснения связанных уроков по совпадающим темам банка |
| `POST /api/v1/learn/units/math-u01/next` | Занятие текущего шага с фиксированным составом |
| `GET /api/v1/learn/units/math-u01/theory` | Блоки теории текущего шага или разобранные примеры |
| `POST /api/v1/learn/units/math-u01/theory/complete` | Открыть практику |
| `GET /api/v1/learn/sessions/{id}` | Задания, тексты и прогресс. Таймер использует `serverNow` и `deadlineAt` |
| `POST /api/v1/learn/sessions/{id}/answers` | Принять, например, `{"itemId":"place_value-1000001","answer":"А","hintUsed":false,"sequence":1}` |
| `POST /api/v1/learn/sessions/{id}/finish` | Итог, разбор, новое состояние юнита и открытые юниты |
| `POST /api/v1/learn/sections/math-s1/test` | Начало или повторное открытие теста секции с таймером |
| `POST /api/v1/learn/units/math-u01/review` | Запланированный повтор юнита |
| `GET /api/v1/learn/mistakes` | Открытые ошибки и число дней с верным похожим ответом |
| `POST /api/v1/learn/mistakes/practice` | Практика с похожими заданиями из банка |
| `POST /api/v1/learn/practice/units/math-u01` | Свободная практика доступного юнита |
| `POST /api/v1/learn/practice/warmup` | Смешанная разминка с таймером |
| `POST /api/v1/learn/units/math-u02/bases` | Проверка основ при повторяющихся ошибках |
| `POST /api/v1/learn/diagnostic` | Начало или продолжение диагностики ученика или гостя |
| `GET /api/v1/learn/diagnostic/result` | Диагностика по секциям, сложность и оценка минут подготовки |
| `GET /api/v1/learn/forecast` | Приблизительный балл, история и юниты с ожидаемым приростом |
| `GET /api/v1/learn/plan/today` | День по Бишкеку, шаги с причинами, цель в минутах и `outlook` |
| `GET /api/v1/learn/plan/week` | Сегодняшний план и предварительные шаги на следующие дни |
| `GET /api/v1/learn/me` | Общий XP, текущая и лучшая серии, дневная цель и дни до ОРТ |

`sequence` увеличивается на один с каждого принятого ответа. Сохранённый ответ по этому номеру можно получить повторной отправкой. В мини-тесте разбор появляется в результате завершения. В практических шагах объяснение приходит сразу после ответа.

Для диагностики гостя передавайте `X-Guest-Id` из `POST /api/v1/guest/start`. Следующие задания приходят в `nextQuestions` квитанции ответа. `{"itemId":"...","answer":null,"sequence":2}` означает «Не знаю». Тот же заголовок при регистрации переносит результат.

## Мой прогресс

Методы требуют учётную запись ученика с доступом к занятиям. Форматы полей описаны в [OpenAPI](openapi.json).

| Запрос | Результат |
|---|---|
| `GET /api/v1/progress/overview` | Прогноз, показатели четырёх разделов ОРТ, слабые темы, карта тем, последние 7 дней, пробники и последние 5 занятий |
| `GET /api/v1/progress/history?limit=20&offset=0` | Завершённые занятия от новых к старым с `total` и `nextOffset` |
| `PATCH /api/v1/me/goal` | Правка `goalScore`, `goalScoreRange`, `examDate` и `minutesPerDay` с проверкой `revision`. Диапазон сохраняется, `goalScore` должен быть его верхней границей. `null` очищает поле. Пропущенные поля и предметные цели сохраняются |
| `POST /api/v1/progress/topics/{slug}/practice` | Открывает или продолжает занятие из 10 задач выбранного юнита. Ответы и завершение идут через `/learn/sessions/{id}` |
| `GET /api/v1/me/streak` | Серия, лучшая серия и текущая неделя |
| `GET /api/v1/me/streak/calendar?month=2026-11` | Дни засчитанной активности за календарный месяц по Бишкеку |

История, недельные счётчики и точность берут одни и те же подтверждённые ответы основного ОРТ из завершённых занятий. Для пробника учитывается последнее принятое значение каждого ответа. Пропуски входят в итог пробника и исключаются из точности по ответам. Временем недели считается сумма минут занятий. Даты возвращаются в `YYYY-MM-DD` по Бишкеку, время на задачу считается по наблюдаемым ответам за 30 дней.

Проценты освоения взвешивают последние 20 ответов. Успешные повторения назначаются через 3, 7, 14 и 30 дней. Для прогноза используются диагностика, практика или последние пробники. Диапазон выражен в тренировочных баллах Mental. Сохраняется снимок за неделю и до девяти точек для истории. Сводка кэшируется на пять минут с проверкой версии ответов и цели на сервере. Поле `insight` сейчас равно `null`.

`TODO(progress)` в конфиге отмечает калибровку шкалы и доли тем после появления подтверждённых данных. Количество вопросов и длительность разделов взяты из брошюры для абитуриентов. [ЦООМО, стр. 6](https://testing.kg/media/uploads/2025/11/14/brosh_rus_2025.pdf)

## Подписка и пробный период

Каждый новый аккаунт получает **пробный период 7 дней** при `POST /auth/register/complete` (в той же транзакции, что и аккаунт). Повторно пробный период одному аккаунту не выдаётся. Аккаунтам, зарегистрированным до выкладки, 7 дней выданы с момента выкладки. Оплата пока не подключена.

```http
GET /api/v1/subscription
→ 200
{
  "plan": "trial", "status": "trialing", "source": "trial",
  "isActive": true, "isTrial": true, "trialUsed": true,
  "trialEndsAt": "2026-11-19T18:30:00Z",
  "periodStart": "2026-11-12T18:30:00Z", "periodEnd": "2026-11-19T18:30:00Z",
  "periodEndsOn": "2026-11-20",
  "daysLeft": 7, "secondsLeft": 604800,
  "enforced": false,
  "actions": [{"code": "subscribe", "available": false, "reason": "payments_unavailable"}],
  "serverNow": "2026-11-12T18:30:00Z"
}
```

Пример снят из теста: регистрация 12.11 в 18:30 UTC (13.11 00:30 по Бишкеку).

| Поле | Смысл |
|---|---|
| `plan` | `trial` или код тарифа (как `code` в `GET /tariffs`); `null` — подписки нет и не было |
| `status` | `trialing` (идёт пробный), `active` (оплачен или выдан поддержкой), `expired` (кончился), `canceled` (закрыт досрочно, например возврат), `none` (подписки нет) |
| `source` | `trial`, `promo`, `manual` (поддержка), `payment` |
| `isActive` | `status` равен `trialing` или `active` |
| `trialEndsAt` | конец пробного периода (UTC), если текущий план пробный, даже если уже кончился; иначе `null` |
| `periodEndsOn` | день конца периода по Бишкеку, для текста «доступ до 20 ноября» |
| `daysLeft` | день конца по Бишкеку минус сегодня по Бишкеку: сразу после регистрации 7, уменьшается в полночь по Бишкеку (18:00 UTC). `0` при `isActive: true` — сегодня последний день, остались часы из `secondsLeft` |
| `secondsLeft` | точный остаток до `periodEnd`, вниз до секунды; `0`, если не действует. Для обратного отсчёта |
| `enforced` | закрывает ли сервер занятия без подписки. `false` (сейчас): доступ открыт всем, плашку «пробный период кончился» показывать можно, закрывать экраны нельзя |
| `actions` | кнопки экрана подписки: `subscribe` (оформить) или `renew` (продлить оплаченную). Пока оплаты нет, `available: false`, `reason: "payments_unavailable"` |

Только вошедший пользователь: без входа и для гостя `401 unauthorized`. Метод подпиской не закрывается. Лимит 120 запросов в минуту с адреса.

**Почему `daysLeft` по календарю, а не делением секунд.** Если делить остаток на сутки с округлением вверх, у ученика, зарегистрированного в понедельник днём, во вторник утром всё ещё «7 дней». По календарю Бишкека число меняется каждую ночь, никогда не больше обещанных 7 и не обнуляется, пока доступ открыт и до последнего дня. Точное время — в `secondsLeft`.

**Пробник и подписка (всегда, при любой `SUBSCRIPTION_ENFORCEMENT`):** пробник не закрывается (его проходит даже гость). `GET /mock-exam/entitlements` у вошедшего ученика с действующей подпиской (в том числе пробной) отдаёт `access_level: "premium"`, все платные возможности (полный разбор, фильтр по теме, все 7 дней плана) и `expires_at` = конец подписки; после конца снова `free`. Гость — `free`.

**Когда владелец включит блокировку** (`SUBSCRIPTION_ENFORCEMENT=true`, см. [configuration.md](configuration.md#подписка)), она закрывает доступ только после конца подписки:

- занятия (всё, что требует доступа к занятиям: курсы, обучение, практика, «Мой план», цели, сохранённые) без действующей подписки отвечают `403 subscription_required`; сотрудники (`staff`) проходят всегда. Профиль `/me`, настройки `/me/settings`, вход и регистрация не закрываются;
- `GET /subscription` и `/me` работают всегда. `study_access` в `/me` остаётся флагом согласия родителя и про подписку не говорит: для экрана подписки смотрите `isActive`.

## Поддержка

Ученик пишет в Telegram-бота поддержки, операторы отвечают из закрытой группы (тема на обращение). Внутри платформы обращений пока нет (этап 2). ТЗ: [specs/support.md](specs/support.md).

- `GET /api/v1/support/channels` (без входа) → `{"telegram_url": "https://t.me/<бот>" | null, "email": "support@mental.kg", "hours_text": "пн–сб 10:00–20:00"}`. Берите контакты отсюда вместо вшитого `VITE_SUPPORT_URL`. `telegram_url: null` — бот не подключён, показывайте только почту. Лимит 120 в минуту с адреса.
- `POST /api/v1/me/telegram/link` (вход) → `{"deep_link": "https://t.me/<бот>?start=<токен>", "expires_at"}`. Кнопка «Написать в поддержку» у вошедшего: создайте ссылку по нажатию и откройте её. Ссылка одноразовая, 10 минут; бот привяжет Telegram к аккаунту, оператор увидит аккаунт и подписку. Бот не подключён — `404 support_bot_unavailable`. Не больше 10 ссылок в час на аккаунт (`429 rate_limited`).
- `GET /api/v1/me/telegram` (вход) → `{"linked": true, "linked_at": "…"}`. Telegram ID не отдаётся.
- `DELETE /api/v1/me/telegram` (вход) → `{"unlinked": true}` (повтор — `false`). Бот напишет «аккаунт отвязан»; открытые обращения остаются.
- Событие учёта `support_open` (источник `platform`, `placement` — откуда нажали) принимается `POST /api/v1/analytics/events`.

Вебхук бота `POST /webhooks/telegram/support` — связь Telegram → сервер, в Swagger не входит (секрет в заголовке, без него `404`).

### Служебные методы для CRM: `/internal/support/*`

Связь сервер-сервер, в публичный Swagger не входит. `X-Service-Key: <CRM_SERVICE_KEY>` (тот же ключ, что у `/internal/commerce`); без ключа на платформе маршрутов нет (`404`), неверный ключ — `403 forbidden`. Лимит 60 в минуту с адреса, ответы `Cache-Control: no-store`.

| Метод | Путь | Что отдаёт |
|---|---|---|
| GET | `/internal/support/tickets?status&category&channel&user_id&date_from&date_to&cursor&limit` | `{"items": [{"id", "number", "status", "category", "channel", "user_id", "linked_telegram", "created_at", "updated_at", "first_response_at", "resolved_at", "closed_reason", "reopened_count", "messages", "context"}], "next_cursor"}`; новые сверху, даты — дни Бишкека, текста нет |
| GET | `/internal/support/tickets/{id}` | `{"ticket", "messages": [{"id", "author", "operator_ref", "internal", "source", "body", "created_at"}], "account": {"user_id", "registered_at", "grade", "subscription", "subscription_until", "last_seen", "name", "phone", "recent_exams", "open_complaints"}}`. `name`/`phone` только при `SUPPORT_SHOW_CONTACTS=true` и 14+. Открытие пишется в журнал (`crm_support_ticket_viewed`) |
| GET | `/internal/support/users/{user_id}/tickets?cursor&limit` | история обращений ученика, формат списка |
| GET | `/internal/support/metrics?date_from&date_to` | `open_now` (по статусам), `created` (по категориям и каналам), `first_response` (медиана и p90 в минутах: всего, в рабочее и нерабочее время), `reopened` (число и доля), `per_100_active`, `undelivered` (ответы не доставлены: бот заблокирован / прочее; сейчас заблокировали бота). Период по умолчанию 30 дней, не длиннее 366 |

## Жалобы, тарифы, промокод, банк

Вход нужен для жалоб и цены, остальное публично.

- `POST /api/v1/complaints` `{"item_ref": "math_compare-04", "text": "Опечатка в условии"}` → `201 {"id", "status": "new", "item_ref", "text", "reply": null, "created_at", "resolved_at": null}`. Не больше 5 жалоб в сутки (`429 complaint_rate_limited`). Статус и ответ: `GET /complaints/{id}`, все свои: `GET /complaints` → `{"items": [...]}`. Чужая и несуществующая жалобы дают `404 complaint_not_found`.
- `GET /api/v1/tariffs` → `{"items": [{"code", "title", "duration_days", "price_kgs": "1500.00", "version", "effective_from"}], "promo_enabled": false}` (пока тарифов нет, `items` пуст). `promo_enabled` становится `true` только при потолке скидки больше 0; старые клиенты могут игнорировать новое поле. Лимит 60 в минуту.
- `POST /api/v1/promo/quote` `{"base_price": "1500.00", "promo_codes": ["SPRING10"]}` → `{"base_price", "final_price", "discount_amount", "applied_pct", "cap_pct", "capped", "applied": [{"code", "discount_pct"}]}`. Деньги строками. Ничего не резервирует. Негодный промокод (нет такого, не действует, исчерпан): `422 promo_invalid`; один код дважды: `422 promo_duplicate`; код в неверном формате: `422 invalid_input`.
- `GET /api/v1/bank/sections` → `[{"section", "subject", "count"}]`, `GET /api/v1/bank/topics?section=<код>` → `[{"section", "topic", "count"}]` (`404 section_not_found`). Самих заданий и ответов здесь нет.

## Все методы

Путь указан от `/api/v1`. «Вход» значит сессия пользователя, «Гость» значит сессия или `X-Guest-Id`, «все» значит без входа. Таблица собрана по [openapi.json](openapi.json): все 76 методов.

### Аккаунт, вход, согласия

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/legal/consent` | все | действующий текст согласия |
| POST | `/guest/start` | все | создать гостя (пробник без регистрации) |
| POST | `/trial/start` | все | телефон перед пробником: заявка в CRM и гость ([раздел](#телефон-перед-пробником)) |
| POST | `/auth/register/start` | все | регистрация, шаг 1: получатель кода и дата рождения |
| POST | `/auth/register/verify` | все | регистрация, шаг 2: подтвердить код |
| POST | `/auth/register/complete` | все | регистрация, шаг 3: пароль и профиль |
| POST | `/auth/resend` | все | отправить код ещё раз |
| POST | `/auth/parent-consent/start` | Вход | только при `PARENT_CONSENT_REQUIRED=true`: указать номер родителя |
| POST | `/auth/parent-consent/confirm` | Вход | только при `PARENT_CONSENT_REQUIRED=true`: подтвердить кодом родителя |
| POST | `/auth/login` | все | вход по телефону или почте и паролю |
| POST | `/auth/logout` | все | выход, `204` |
| POST | `/auth/logout-all` | Вход | выйти на всех устройствах, `204` |
| POST | `/auth/password/reset/start` | все | сброс пароля, шаг 1: телефон или почта |
| POST | `/auth/password/reset/verify` | все | сброс пароля, шаг 2: подтвердить код |
| POST | `/auth/password/reset/complete` | все | сброс пароля, шаг 3: новый пароль |
| GET | `/me` | Вход | мой профиль |
| PATCH | `/me` | Вход | изменить профиль |
| POST | `/me/password` | Вход | сменить пароль по текущему, другие устройства выходят ([раздел](#настройки)) |
| GET | `/me/settings` | Вход | мои настройки: язык, цель на день, звук, уведомления |
| PATCH | `/me/settings` | Вход | изменить настройки (только переданные поля) |
| GET | `/me/sessions` | Вход | мои активные сессии |
| GET | `/me/consents` | Вход | мои согласия |
| POST | `/me/data-deletion-request` | Вход | запросить удаление данных |

### Пробный ОРТ

Все пути пробника от `/mock-exam`.

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/mock-exam/exams` | все | доступные варианты пробника: краткий и полный |
| GET | `/mock-exam/exam` | все | один вариант: `?variant=full` или `short` |
| GET | `/mock-exam/entitlements` | Гость или вход | текущие права: бесплатно или платный доступ |
| GET | `/mock-exam/attempts/active` | Гость или вход | открытая попытка после сверки таймеров |
| GET | `/mock-exam/attempts` | Гость или вход | история: `?variant=&limit=&cursor=` |
| POST | `/mock-exam/attempts` | Гость или вход | начать (или вернуть открытую), нужен `Idempotency-Key`; `201` новая, `200` уже была |
| GET | `/mock-exam/attempts/{attempt_id}` | Гость или вход | снимок попытки |
| GET | `/mock-exam/attempts/{attempt_id}/sections/{section_id}/questions` | Гость или вход | вопросы открытого раздела, без ключей |
| PUT | `/mock-exam/attempts/{attempt_id}/answers/{question_id}` | Гость или вход | сохранить ответ |
| PUT | `/mock-exam/attempts/{attempt_id}/flags/{question_id}` | Гость или вход | пометить или снять флажок |
| PUT | `/mock-exam/attempts/{attempt_id}/navigation` | Гость или вход | запомнить последний просмотренный вопрос |
| POST | `/mock-exam/attempts/{attempt_id}/sections/{section_id}/complete` | Гость или вход | завершить раздел досрочно, нужен `Idempotency-Key` |
| POST | `/mock-exam/attempts/{attempt_id}/finish` | Гость или вход | завершить попытку, нужен `Idempotency-Key` |
| GET | `/mock-exam/attempts/{attempt_id}/result` | Гость или вход | итог попытки (приблизительная оценка) |
| GET | `/mock-exam/attempts/{attempt_id}/reviews` | Гость или вход | разбор: `?outcome=&section_id=&topic_id=&page=&page_size=` |
| GET | `/mock-exam/attempts/{attempt_id}/plan` | Гость или вход | план на 7 дней (один день бесплатно) |
| PUT | `/mock-exam/attempts/{attempt_id}/plan/days/{day}` | Гость или вход | отметить день плана |

### Подписка

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/subscription` | Вход | моя подписка: план, статус, сколько осталось пробного периода ([раздел](#подписка-и-пробный-период)) |

### Банк, жалобы, цены, учёт

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/bank/sections` | все | разделы банка и число проверенных заданий |
| GET | `/bank/topics` | все | темы раздела: `?section=<код>` |
| GET | `/tariffs` | все | тарифы |
| POST | `/promo/quote` | Вход | цена с промокодами (предпросмотр) |
| GET | `/complaints` | Вход | мои жалобы |
| POST | `/complaints` | Вход | пожаловаться на задание |
| GET | `/complaints/{complaint_id}` | Вход | одна моя жалоба |
| POST | `/analytics/events` | все | события лендинга и занятий (JSON или `text/plain`) |
| GET | `/analytics/report` | staff | отчёт: `?days=1..90` |

### Мой план

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/study-plan` | Вход | мой план: задания, статусы, сроки |
| POST | `/study-plan` | Вход | ответить на задание: проверка, статус, новая версия |
| POST | `/study-plan/check` | Вход | проверить один ответ без записи |

### Сохранённые

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/saved` | Вход | мои сохранённые: `?kind=&page=&page_size=` ([раздел](#сохранённые)) |
| PUT | `/saved/{kind}/{ref_id}` | Вход | сохранить; `201` новое, `200` уже было |
| DELETE | `/saved/{kind}/{ref_id}` | Вход | убрать, `204` |
### Цели ученика

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/learning/goals` | Вход | мои цели: балл ОРТ, предметы, дата, время в день |
| PUT | `/learning/goals` | Вход | сохранить цели целиком (с версией) |
### Практика

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/practice/sets` | Вход | наборы практики, доступность, последний итог |
| POST | `/practice/sets/{set_id}/attempts` | Вход | начать тест или вернуть открытый (`201` или `200`) |
| GET | `/practice/attempts/{attempt_id}` | Вход | вопросы попытки и разборы отвеченных |
| POST | `/practice/attempts/{attempt_id}/answers` | Вход | ответ на вопрос, сразу разбор |
| POST | `/practice/attempts/{attempt_id}/finish` | Вход | завершить тест, итог |
| GET | `/practice/attempts/{attempt_id}/result` | Вход | итог завершённого теста |
| GET | `/practice/attempts/{attempt_id}/passages` | Вход | тексты к вопросам попытки (чтение) |
| GET | `/practice/difficulty` | Вход | уровень заданий по разделам (адаптивная сложность, только показ) |

### Обучение

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/learning` | Вход | сводка ученика: профиль, домашние задания, история, пробник, активность |
| PUT | `/learning/profile` | Вход | имя, класс и цели |
| POST | `/learning/activities/complete` | Вход | ответить на занятие (задание плана, набор практики, занятие курса): проверка, разбор, запись |
| GET | `/learning/progress` | Вход | серия, минуты, активность, точность по предметам |
| GET | `/learning/history` | Вход | история занятий с фильтрами; пробники и теория по `include` |

### Курсы

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/courses` | Вход | список курсов |
| GET | `/courses/{course_id}` | Вход | уроки и занятия курса по порядку, без вопросов |
| GET | `/lessons/{lesson_id}` | Вход | занятие: тексты, навыки, вопросы из банка без ответов |
| POST | `/lessons/{lesson_id}/try` | Вход | «сделай сам»: проверить вписанный ответ; ответ — после 2 неверных |

### Поддержка

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/support/channels` | все | контакты поддержки: Telegram-бот, почта, рабочее время |
| POST | `/me/telegram/link` | Вход | одноразовая ссылка на бота с привязкой Telegram |
| GET | `/me/telegram` | Вход | привязан ли Telegram |
| DELETE | `/me/telegram` | Вход | отвязать Telegram |

### Служебные

| Метод | Путь | Кто | Что делает |
|---|---|---|---|
| GET | `/health/live` (вне `/api/v1`) | все | процесс жив |
| GET | `/health/ready` (вне `/api/v1`) | все | база и Redis доступны, иначе `503 not_ready` |

Консультация: `GET /consultation` — прочитать свою анкету; `PUT /consultation` — сохранить анкету гостя перед регистрацией ([контракт](consultation.md)).

Итого методов: 85 по [openapi.json](openapi.json) (с 16.11 — плюс 4 метода поддержки).

## Лимиты

Числа взяты из кода (`accounts/policy.py`, `accounts/password_change.py`, `exam/router.py`, `commerce`, `analytics`, `trial`, `practice`, `preferences`, `saved`). При превышении приходит `429` и заголовок `Retry-After` (секунды).

| Действие | На пользователя, гостя или получателя | На адрес |
|---|---|---|
| Начать попытку | 30 в сутки (`EXAM_STARTS_PER_DAY`) | 100 в час |
| Запись в попытке (ответы, флажки, позиция, завершение раздела и попытки, отметка дня плана) | 600 в минуту | 3 000 в минуту |
| Вопросы раздела | 30 за 10 минут | 300 за 10 минут |
| Вход (считаются неудачные попытки) | 10 за 15 минут на пару «получатель + адрес», 50 за 15 минут на получателя со всех адресов | 300 за 15 минут (все попытки) |
| Регистрация (`register/start`) | 3 в час на получателя | 200 в час |
| Отправка кода (регистрация, сброс, согласие родителя, повтор) | 5 в час и 10 в сутки на получателя; новый код на тот же поток не чаще раза в 60 секунд | 100 в час; на весь сервис 5 000 в сутки |
| Проверка кода (`verify`, `complete`, `confirm`) | 20 в сутки на токен потока, 20 в сутки на получателя | 300 за 15 минут |
| Создать гостя | нет | 300 в час |
| Телефон перед пробником (`trial/start`) | 5 в час на номер | 60 в час |
| Текст согласия (`GET /legal/consent`) | нет | 60 в минуту |
| Тарифы (`GET /tariffs`) | нет | 60 в минуту |
| Подписка (`GET /subscription`) | нет | 120 в минуту |
| Жалобы (`POST /complaints`) | 5 в сутки на ученика | нет |
| События учёта (`POST /analytics/events`) | нет | 120 в минуту |
| Отчёт учёта (`GET /analytics/report`) | нет | 30 в минуту |
| Курсы и занятия (`GET /courses`, `/courses/{id}`, `/lessons/{id}`) | нет | 120 в минуту |
| Смена пароля (`POST /me/password`) | 5 неудачных за 15 минут на аккаунт (успешная не тратит) | 30 за 15 минут (все попытки) |
| Настройки (`/me/settings`) | нет | чтение 120, запись 60 в минуту |
| Сохранённые (`/saved`) | 500 сохранённых на ученика (предел, не частота) | чтение 120, сохранение и удаление 60 в минуту |
| Практика: начать тест | нет | 30 в минуту |
| Практика: ответ, завершение | нет | 60 в минуту |
| Практика: наборы, попытка, итог (`GET`) | нет | 120 в минуту |

Если хранилище лимитов (Redis) недоступно, запись в идущей попытке (ответы, флажки, позиция, завершение раздела и попытки, день плана) и вопросы раздела проходят без лимита, пока оно не вернётся: таймер идёт, и ученик не должен терять ответы. Чтение (`GET`) по общему лимиту (согласие, тарифы, отчёт) тоже проходит без лимита, пока включена настройка `RATE_LIMIT_FAIL_OPEN_READS` (по умолчанию включена). Начать попытку, вход, регистрация, коды, события учёта и `trial/start` в этот момент получают `503 rate_limit_unavailable`.

Блокировка входа: неудачные попытки считаются отдельно по паре «получатель + адрес» (IPv6 по /64) и по получателю со всех адресов вместе. Успешный вход попытку не тратит. Десять неудач с одного адреса не мешают войти с другого. При любом лимите входа ответ одинаков (`429 rate_limited`, `Retry-After: 900`): по нему нельзя понять, какой лимит сработал и есть ли такой аккаунт.

## Отчёты об ошибках браузера

`POST /api/v1/client-errors`: `{visitor_id: UUID, errors: [...]}`. 1–10 записей, поля `message` (500 символов), `stack` (4096 байт UTF-8), `url` (без query/fragment/credentials), `release` (SHA, 7–40 hex), `user_agent` (500 символов), `ts` (ISO с timezone). Перед записью сервер удаляет похожие на email, +996 телефоны и секреты/токены значения и обрезает длинный текст. Ответ 202 `{accepted: N}`. user_id берётся только из cookie, иначе null. Origin как у accounts; лимит 60 пачек/IP и 6/visitor в минуту. Входящие сообщения не логируются.

CRM: `GET /internal/client-errors?limit=50` и `/internal/client-errors/groups?limit=50` с `X-Service-Key`, максимум 200 строк, no-store. Без CRM_SERVICE_KEY маршруты не подключаются. Очистка по серверному received_at через `python -m mental.maintenance`, CLIENT_ERRORS_RETENTION_DAYS=30 по умолчанию. Сначала применить additive миграцию client_errors_0001, затем выпустить API и клиент.

### События консультации лендинга

`source=landing` принимает все события из `tests/modules/analytics/landing-contract.json`. Дополнительное свойство `step` — id шага, обрезается до 64 символов. Имена, ответы, баллы и предметы не передаются; неизвестные свойства удаляются. Клиент соблюдает те же настройки согласия, что Google Analytics.

CRM-воронка сохраняет старые этапы и добавляет: открытие консультации, первый ответ, завершение диагностики, получение плана, успешную регистрацию. Считаются уникальные visitor_id. `onboarding_registered` отправляется только после успешного ответа регистрации; `onboarding_completed` также бывает после входа существующего аккаунта и не считается регистрацией. Это клиентская воронка с возможными пропусками при отключённой аналитике. Сначала выпускать #123 → #121 → #122 → этот PR, затем лендинг.
