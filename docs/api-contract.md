# API: подключённые сервисы и демонстрационные контракты

## Мой план: API аккаунта

`/homework` работает в production и development после входа. База API аккаунта: `https://api.mental.kg/api/v1` в production, `/auth-api` через Vite proxy в development. Запросы используют cookie сессии (`credentials: include`), Zod, AbortSignal и timeout через `shared/api`; POST отправляет `Content-Type: application/json`. У путей нет завершающего слэша: перенаправление может превратить POST в GET. Контракт сверен с [backend API guide](https://github.com/mental-kg/mental-platform/blob/main/docs/api.md#мой-план), ответом авторизованного `GET /study-plan` и уточнением бэкенд-разработчика 11.11.2026. [Swagger](https://api.mental.kg/docs) защищён паролем документации.

Отдельный MSW-стенд включается только в development/tests при `VITE_ENABLE_STUDY_PLAN_MOCKS=true`; по умолчанию запросы идут в настоящий API. Старый `learningDemo` по-прежнему показывает прежний учебный стенд. Production исключает fixtures и ключи ответов.

| Запрос                   | Вход                                                        | Успешный ответ                                                                |
| ------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `GET /study-plan`        | Без body                                                    | `StudyPlan`: `{revision, today, units, tasks}`                                |
| `POST /study-plan/check` | `{taskId, questionId, answer: optionId}`                    | `{questionId, correct, explanation}`                                          |
| `POST /study-plan`       | `{revision, taskId, answers: Record<questionId, optionId>}` | `{plan: StudyPlan, complete, feedback: {questionId, correct, explanation}[]}` |

Схемы находятся в `entities/study-plan`. Unit содержит `{id, title, subject}`. Task содержит `{id, title, unitId, subject, kind, minutes, due, status, body, theory, video?, questions}`; `kind` — `theory | exercise | quiz`, вопрос — `{id, prompt, options: {id, text}[]}`. `theory` — массив шагов `{title, body, scene, stage, labels}`; `scene` — `fraction | reading | analogy`, `stage` — целое 0–2, `labels` — строки для схемы. При отсутствии поля схема использует пустой массив. Восемь текущих заданий содержат по три шага теории там, где она нужна. `today` приходит с сервера по времени Бишкека, первое открытие фиксирует день отсчёта для `due`. Snapshot не передаёт ключи ответов.

Необязательный `video` содержит `{title, src, poster, captions, transcript, chapters: {time, title}[]}`. При наличии объекта все эти поля обязательны: title — непустая строка, media-поля src/poster/captions начинаются с root-relative `/` (кроме `//`) или `https://`, transcript — строка, time — неотрицательное число секунд. Порядок глав задаёт источник; time — целевая позиция перемотки, не обязательное начало озвучивания. В локальном ролике первая метка равна 0, последующие смещены на 1.5 секунды от начала сцены и округлены вверх до 0.1 секунды для перехода к наглядному кадру. Текущий fixture добавляет локальный видеоурок только к `plan-fraction-theory`; остальные задания сохраняют прежний формат. Это расширение внутреннего snapshot, без нового backend endpoint, media upload или внешнего видеосервиса.

Интерактивная теория и видео относятся к одному taskId и одному статусу. Видео не добавляет отдельное задание или запись прогресса. В видеорежиме событие `ended` лишь разблокирует явное «Завершить теорию»; затем отправляется тот же итоговый POST с `answers: {}` и текущей revision. Положение плеера, факт достижения конца и выбранный формат остаются в памяти. Перемотка до конца разрешена: клиент не доказывает полный или добросовестный просмотр, а API не проверяет просмотр. Завершение показывается после успешного ответа итогового POST.

`/check` проверяет, что task существует, question принадлежит ему и answer является вариантом этого вопроса. Успех возвращает правильность и объяснение выбранного ответа, без правильного option ID. Endpoint не изменяет план и не обновляет Query snapshot. Он не означает сохранение или завершение задания; шаг, ответы и feedback остаются в памяти открытого окна.

Итоговый `POST /study-plan` повторно проверяет все ответы. Теория имеет пустой массив вопросов и завершается с `answers: {}`. Для упражнений и квизов нужен ответ на каждый вопрос. Успешный ответ содержит полный план с `revision + 1`. Статус задания можно только повысить: `new → attempted → familiar → proficient → mastered`. `complete` относится к текущей попытке и может быть `false` при ранее достигнутом завершённом статусе. Текущий пошаговый UI допускает переход дальше только после верного ответа, поэтому обычная итоговая отправка практики содержит исправленные ответы; точность первой попытки не хранится.

Только MSW-стенд хранит `{revision, anchor, statuses}` в localStorage под ключом `mental-study-plan-preview:v1`. На настоящем API прогресс принадлежит аккаунту и перечитывается с сервера. `revision` берётся из последнего GET или POST; повтор со старой revision отклоняется. Отдельного idempotency key в подключённом контракте нет. Статусы и счётчики плана не являются официальным результатом ОРТ.

Сервер возвращает 401 без сессии, 403 при чужом Origin, 409 `plan_version_conflict` при изменении revision и 422 `plan_invalid_answers` при неверных или неполных ответах. UI перечитывает snapshot после 409 и сохраняет ответы для повтора; более старый mutation snapshot не заменяет более новую cached revision. Ошибка записи не подтверждает завершение. Выход из текущего задания предупреждает о потере попытки, отмена выхода сохраняет её состояние; reload восстанавливает только подтверждённые статусы. MSW также моделирует 503 при отказе browser storage. Fixtures и ключи остаются в `app/mocks`, исключаются из production. [Поведение, очередь и ограничения](study-plan.md).

## Мок-урок по запросу от 11.11.2026

`GET /__lesson-preview` и `POST /__lesson-preview` обслуживаются только development MSW, отдельно от настоящего API. Это не маршруты backend Mental. POST принимает `{revision, action: 'start', entry?: 'lesson' | 'theory'}` (по умолчанию теория), `{revision, action: 'continue' | 'restart'}` либо `{revision, action: 'answer', optionId}`. Ответ — валидированный `LessonSnapshot` с фазой, теорией, текущим вопросом без ключа, обратной связью только после проверки и счётчиками первой попытки/повтора. Схемы находятся в `entities/course-lesson`.

Запись `mental-course-preview:v1` в localStorage предшествует успешному ответу. Операции сериализуются, Web Locks защищает вкладки при поддержке браузером. Старая revision даёт 409 с перечитыванием snapshot, неверное действие — 422, отказ или повреждение хранилища — 503 без сброса данных. Это локальное состояние макета для браузера, не серверный прогресс ученика. Мок-данные и ключи ответов исключаются из production. [Сценарий, границы и подключение](course-learning.md).

Главная аккаунта также использует `GET /mock-exam/attempts/active` через auth base и cookie без `X-Guest-Id`; ответ `{ attempt: snapshot | null }` валидируется существующей snapshot-схемой. MSW-стенд возвращает пустую активную попытку для mock-сессии и 401 без неё. Метаданные `GET /mock-exam/exams` задают отображаемые форматы, длительность и число вопросов. Подробности композиции — [illustrations.md](illustrations.md).

**Статус:** авторизация, профиль кабинета, история пробников, права доступа, каталог тем и диагностические пробники подключены к backend. Точный контракт кабинета — [platform-account.md](platform-account.md). Контракты прежних экзаменов и учебных занятий ниже остаются предложением и изолированной development/test MSW-реализацией.

Короткий и полный `/ort` используют реальный `/api/v1/mock-exam` и `/trial/start` из предоставленного API guide, а не прежний проектируемый `/main-ort`. Точный подключённый контракт и ограничения — [диагностические пробники](diagnostic-ort.md). Локальный журнал ответов сохраняется в IndexedDB до подтверждения сервером; сервер остаётся источником результата и дедлайнов.

Математический пробник использует отдельный `/api/v1` wire-контракт и adapter к общему controller. Полные схемы, correction budget и API описаны в [ort-math-exam.md](ort-math-exam.md). Ниже сохранён контракт короткого `/exam/ort`.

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

MSW auth включается отдельно через `VITE_ENABLE_AUTH_MOCKS=true` только в development/tests. Он моделирует вход по телефону/почте, профиль, ограниченный доступ, Retry-After и cookie; он не обеспечивает серверную безопасность и не доказывает перенос реальных гостевых данных. Учебные mocks и их профиль не связаны с реальным аккаунтом. Восстановление пароля присутствует в Swagger, но UI этого потока пока не подключён.

### Регистрация

Публичный `/register` принимает только разрешённый локальный `redirect` и необязательный список `subjects` через запятую. Разрешены коды из `CompleteIn`, от одного до десяти уникальных предметов; при неверном коде или дубле весь список отклоняется. После регистрации клиент возвращает ученика только на безопасный маршрут платформы.

| Запрос                                                                 | Назначение                                                                                                      |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET /legal/consent`                                                   | Текущая версия и текст согласия, включая признак `stored_outside_kg`                                            |
| `POST /auth/register/start`                                            | Ровно один контакт: телефон или почта, плюс `birth_date`; возвращает токен, срок кода и `verification_required` |
| `POST /auth/register/verify`                                           | Проверяет шестизначный код только при `verification_required: true`                                             |
| `POST /auth/register/complete`                                         | Отправляет пароль, имя, класс, цель, предметы и текущую `consent_version`; сервер устанавливает cookie          |
| `POST /auth/parent-consent/start`, `POST /auth/parent-consent/confirm` | Отдельный код для родителя, если аккаунт ожидает его согласия                                                   |
| `GET /me`                                                              | Подтверждает сессию и доступ перед переходом в платформу                                                        |

При `verification_required: false` токен уже подтверждён: форма сразу открывает профиль и затем вызывает `complete`, без `verify`. Режим определяется отдельно для телефона и почты; на 11.11.2026 у боевого API телефон возвращает `false`, почта — `true`. Запросы регистрации используют `VITE_AUTH_API_URL`, `credentials: include`, JSON, AbortSignal и timeout; `X-Guest-Id` при наличии передаётся на завершении. Этап после перезагрузки восстанавливается по серверной cookie. Код повторно отправляется только через предусмотренный сервером сценарий. В development MSW применяет фиктивные код и текст согласия; production не включает mocks. Согласие на реальном API не создаётся в автоматических тестах.

Проверки обновления: 132 unit-теста успешны; полный E2E — 103/104, после исправления ожидания фокуса в отдельном dropdown-тесте повторный auth + dropdown — 18/18. Вход и перенос гостевых пробников на живом аккаунте пока не подтверждены: тестового аккаунта нет.

## Transport и anonymous access

База из `VITE_API_URL`, по умолчанию `/api`. JSON, UTF-8, `Cache-Control: no-store` для попыток/результатов. Client Fetch использует `credentials: include`, `Accept: application/json`, `Content-Type: application/json`, `X-Requested-With: MentalAcademy` для mutations. Лимит ожидания клиента — 12 секунд; истечение ожидания не доказывает, что операция на сервере не произошла.

Backend создаёт анонимную сессию при GET metadata/active-attempt и возвращает криптографически случайную opaque cookie: `HttpOnly; Secure; SameSite=Lax; Path=/`, без `Domain` при same-origin proxy. Сессия хранится и проверяется сервером. UUID попытки — только идентификатор, **не право доступа**. Каждый endpoint проверяет связь session→attempt. Для чужой попытки желательно 404 без раскрытия существования; для явного ограничения роли — 403. Отсутствующая/истёкшая сессия — 401.

Сервер проверяет Origin/Referer mutations и custom-header policy; при cross-origin API нужны точный CORS allowlist, credentials и preflight, а не `*`. SameSite и сам заголовок без серверных проверок не являются достаточной CSRF-защитой. Требуются rate limits на создание, idempotency storage и лимит одной активной попытки per session/exam. Не хранить долгоживущие auth-токены в Web Storage. Регистрация необязательна.

MSW использует доступную JS cookie `mental_demo_session` и IndexedDB `mental-demo-server`; это только имитация принадлежности данных браузеру. Cookie не HttpOnly, её можно подделать; fixture key и часы находятся в клиентском коде. Безопасность, атомарность между разными браузерами и античит не моделируются.

## Schemas

Точные клиентские Zod-схемы находятся в `entities/exam`, `entities/question`, `entities/exam-attempt`.

```ts
type Answer = { optionId: string; sequence: number }; // положительное целое

type Attempt = {
  id: string; // UUID
  status: 'active' | 'completed';
  startedAt: string; // ISO UTC
  expiresAt: string; // ISO UTC, immutable
  serverNow: string; // ISO UTC, новое значение при каждом GET
  answers: Record<string, Answer>; // questionId -> последний принятый ответ
};

type Question = {
  id: string;
  section: string;
  prompt: string;
  options: { id: string; text: string }[];
};

type Result = {
  attemptId: string;
  correct: number;
  total: number;
  answered: number;
  completedAt: string; // ISO UTC
  demo: boolean;
};
```

`Question` не содержит correct answer, weights или решений. Ответы/баллы официального ОРТ требуют отдельно согласованной модели; текущий Result — число верных ответов учебного набора. Значение `demo` обязательно для исключения ложных claims.

## Endpoints

| Method / path                           | Запрос                                                                     | Успех                                           |
| --------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------- |
| `GET /exams/ort`                        | —                                                                          | 200: Exam metadata                              |
| `GET /exams/ort/active-attempt`         | session cookie                                                             | 200: `{attemptId: UUID                          | null}` |
| `POST /exams/ort/attempts`              | `{}`, `Idempotency-Key: UUID`                                              | 201: Attempt; replay 200 с той же попыткой      |
| `GET /attempts/:id`                     | session cookie                                                             | 200: Attempt с текущим serverNow                |
| `GET /attempts/:id/questions`           | session cookie                                                             | 200: Question[] текущего immutable exam version |
| `PUT /attempts/:id/answers/:questionId` | Answer                                                                     | 200: точно принятый Answer                      |
| `POST /attempts/:id/finish`             | `{expectedSequences: Record<questionId, number>}`, `Idempotency-Key: UUID` | 200: один неизменяемый Result                   |
| `GET /attempts/:id/result`              | session cookie                                                             | 200: Result; 409 если ещё не завершён           |

Exam metadata:

```json
{
  "id": "ort",
  "title": "Пробный ОРТ",
  "description": "Короткая тренировочная попытка",
  "durationSeconds": 1200,
  "questionCount": 6,
  "sections": [
    { "id": "math", "title": "Математика", "questionCount": 2 },
    { "id": "analogy", "title": "Аналогии", "questionCount": 2 },
    { "id": "reading", "title": "Понимание текста", "questionCount": 2 }
  ],
  "demo": true
}
```

Для большого экзамена согласовать `GET .../questions?sectionId=...` и immutable манифест с question IDs. Текущий клиент загружает маленький набор целиком, не всю базу заданий.

## Версии и атомарность

Sequence монотонно растёт **для каждого вопроса в попытке**. Backend атомарно сравнивает сохранённую версию:

- Большая sequence: сохранить новый optionId и sequence.
- Равная sequence и тот же optionId: replay, вернуть 200 без дополнительных эффектов.
- Меньшая sequence либо равная с другим optionId: 409; не менять данные.
- Невалидный вопрос/optionId: 422.
- Попытка завершена или deadline пройден: 410, даже если браузер продолжает показывать время.

Client сериализует запросы одной вкладки и использует Web Locks между вкладками origin. Backend всё равно обязан проверять версии атомарно: клиенты и прокси могут повторять/переупорядочивать запросы. При 409 frontend сохраняет локальную очередь, останавливает автоповтор и предлагает reload/reconciliation. Нельзя реализовать «последний пришедший запрос побеждает».

Создание имеет stable key на время submit/retry; backend хранит ключ в scope session+exam. Повтор с тем же ключом возвращает ту же попытку; параллельные разные ключи также возвращают текущую активную попытку. Refresh после потерянного ответа восстанавливает active-attempt через сессию.

Finish key сохраняется в IndexedDB. Серверная transaction блокирует попытку, проверяет принадлежность и дедлайн, сверяет `expectedSequences` для досрочного завершения, создаёт единственный результат, переводит status в completed. Уникальное ограничение result.attemptId обязательно. Повторные finish, даже с другим ключом, возвращают тот же результат без новых начислений.

## Жизненный цикл и deadline

1. Server фиксирует immutable exam version, startedAt/expiresAt, создаёт active attempt.
2. Клиент получает вопросы и серверные timestamps; правильно ответить может и анонимный студент.
3. PUT разрешены только до expiresAt по серверным часам.
4. Ручное завершение сначала flush-ит очередь. Если она не пуста, UI не обещает результат.
5. При истечении времени сервер самостоятельно завершает attempt или делает это при следующем GET/finish. Не полагаться на клиентский timer.
6. При deadline finish принимает пустой `expectedSequences`, считает только уже принятые ответы. Client timestamps не оправдывают позднюю отправку: их можно изменить.
7. Результат immutable; правила публикации правильных ответов и объяснений нужно согласовать отдельно.

MSW не имеет фонового серверного job: deadline проверяется при PUT и finish. Это сознательная граница демонстрации, не требование к production.

## Offline и восстановление

UI обновляется сразу, затем commit IndexedDB, затем PUT. «Сохранено» означает ACK и фиксацию локального журнала; «Сохраняется» — незавершённый процесс, «Ожидает подключения» — durable pending, «Не сохранено» — ошибка storage/протокола. Retry при online и через 10 секунд применяется только к идемпотентным pending PUT.

GET snapshot + local journal согласуются по sequence, новый local остаётся pending. Не перезаписывать новую версию старым ответом сервера. Данные из Query cache не считаются достаточным источником истины при reload. Для начала/recovery нужен успешный серверный GET; cold offline launch не реализован.

При потере finish response GET attempt/result позволяет получить уже созданный результат. Ошибка диска не выдаётся за сохранение; не закрывать страницу до исправления. Политика восстановления после очистки браузера, смены устройства и привязки анонимной попытки к аккаунту требует отдельного backend-контракта.

## Ошибки

Рекомендуемый JSON: `{code: string, requestId?: string}` без stack trace. Клиент классифицирует по HTTP status и никогда не показывает raw response body.

| Status                  | Значение                     | Действие клиента                                      |
| ----------------------- | ---------------------------- | ----------------------------------------------------- |
| 400 / 422               | Некорректный запрос/ответ    | Без автоповтора, явная ошибка                         |
| 401                     | Сессия отсутствует/истекла   | Не повторять бесконечно; новое открытие приложения    |
| 403                     | Нет доступа                  | Сохранить локальные pending, остановить sync          |
| 404                     | Не найдено/чужая попытка     | Без раскрытия чужих данных                            |
| 409                     | Конфликт версии/не завершена | Reconcile или продолжить активную попытку             |
| 410                     | Deadline/attempt closed      | Ответ не принят; завершить/получить результат         |
| 429                     | Rate limit                   | Сейчас явная ошибка; Retry-After требует согласования |
| 5xx / network / timeout | Временная недоступность      | Bounded query retry, durable PUT replay               |

## Что требуется от backend

Утвердить routes/schema, серверную сессию и CSRF/CORS, TTL анонимных попыток и retention, атомарное sequence/versioning, идемпотентные create/finish, серверное время/финализацию, схему официальных баллов, правила выдачи заданий/ответов и ограничения нагрузки. Затем реализовать сервис и прогнать тот же E2E сценарий против staging без MSW.

## Учебная платформа: локальный mock API

По запросу на демонстрацию учебной платформы добавлен отдельный MSW-контракт. Это frontend-only сценарий без подключённого backend, авторизации, официальных результатов или синхронизации между устройствами. Он включается вместе с development mocks (`VITE_ENABLE_MOCKS=true`). Production-сборка не содержит учебные fixtures, ключи ответов и MSW handlers.

Клиентские Zod-схемы и TanStack Query hooks находятся в `entities/learning`. Все запросы идут через `shared/api` с AbortSignal и лимитом ожидания 12 секунд. `useLearning()` возвращает общий snapshot; успешные `useCompleteActivity()` и `useUpdateLearningProfile()` обновляют общий query key `['learning']`, чтобы домашние задания, прогресс, главная страница и профиль показывали согласованные данные.

| Method / path                        | Запрос                                                                                        | Успех                                         |
| ------------------------------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `GET /learning`                      | demo session cookie                                                                           | 200: `LearningOverview`                       |
| `POST /learning/activities/complete` | `{kind: 'homework' \| 'lesson' \| 'practice', itemId, answers: Record<questionId, optionId>}` | 200: `ActivityCompletion`                     |
| `PUT /learning/profile`              | `{name, grade, targetScore, dailyMinutes}`                                                    | 200: сохранённый профиль с неизменным `phone` |

`LearningOverview` содержит `profile`, четыре `subjects` (`math`, `analogies`, `reading`, `grammar`), восемь `lessons`, восемь `homework`, четыре набора `practice`, историю `history`, демонстрационный исходный `lastTest` и дневную активность `activity`. Каждый урок содержит текст и три вопроса; каждый вопрос имеет только `id`, `prompt`, `options: {id, text}[]`. Справочник правильных ответов и объяснений остаётся в `app/mocks`. Даты дедлайнов домашних заданий имеют формат `YYYY-MM-DD`, время завершения в истории — ISO UTC. Исходный mock-тест имеет 112 из 245 баллов. Тренировки не пересчитывают его результат в официальный балл ОРТ.

Для завершения нужны ответы на все вопросы выбранного задания и допустимые option IDs; отсутствующий item — 404, неполные или неверные ответы — 422. Ответ `ActivityCompletion` имеет поля `{correct, total, completed, explanations: {questionId, correctOptionId, explanation}[]}`. `completed: true` означает, что занятие закончено, в том числе при ошибках во всех ответах. Первое завершение фиксирует одну запись истории и минуты в scope `kind + itemId`. Повтор проверяет текущие ответы и заменяет результат и точность этой записи; повтор с теми же ответами возвращает тот же результат. Дата первого завершения, число записей и минуты при повторе не меняются. Прогресс предмета определяется завершёнными уроками, практика не отмечает уроки завершёнными.

Профиль принимает имя после trim длиной 2–60 символов, `grade` из `9`, `10`, `11`, `graduate`, целевой балл 110–245 и дневную цель 5–180 минут (целые числа). Телефон доступен только для чтения; дополнительные поля в mutation отклоняются.

Mock-состояние версии 1 хранится в `localStorage` под ключом `mental-learning-demo:v1:<demo session cookie>`. Handler читает и валидирует сохранённые данные при каждом запросе, сериализует операции и использует Web Locks между вкладками при наличии API. Mutation отвечает успехом только после записи. Ошибка чтения, повреждённые данные или ошибка записи дают 503 `LEARNING_STORAGE_UNAVAILABLE`; предыдущее сохранённое состояние не подменяется пустым. Отсутствующая demo cookie даёт 401. Это имитация локального хранения, а не серверная гарантия безопасности или полноценный backend.

## Личный кабинет: development-preview API

Только при `env.accountPreview` (DEV-only, `VITE_ENABLE_ACCOUNT_PREVIEW=true` по умолчанию) страница `/progress` получает отдельный snapshot через MSW. Имя и класс берутся из авторизованной сессии `GET /me`, а учебные показатели остаются демонстрационными. Это не backend аккаунта; существующая авторизация остаётся обязательной. Схемы и Query-клиент находятся в `entities/account-preview`, данные и обработчики — только в `app/mocks/account-preview-*`. Маршруты `/profile`, `/saved`, `/ranking`, `/settings` удалены. «Сохранённые», «Рейтинг» и «Настройки» видны только как disabled-пункты меню.

- `GET /__account-preview` → 200 `AccountPreview`: `{revision, profile, settings, stats, skills, activity, achievements, recent, saved, ranking}`.
- `PATCH /__account-preview` с текущей `revision` и `kind: 'profile'` плюс полным `profile`, либо `kind: 'settings'` плюс полным `settings`, либо `kind: 'remove-saved' | 'restore-saved'` плюс `id` → 200 новый `AccountPreview`. Поля проверяются Zod-схемами `entities/account-preview/model/schema.ts`.
- 409 `ACCOUNT_PREVIEW_VERSION_CONFLICT` при устаревшей revision; 422 `ACCOUNT_PREVIEW_INVALID_INPUT` при неверном payload; 404 `ACCOUNT_PREVIEW_ITEM_NOT_FOUND` при неизвестном saved ID; 503 `ACCOUNT_PREVIEW_STORAGE_UNAVAILABLE` при ошибке чтения, записи или повреждённом snapshot.

`mental-account-preview:v1` хранит revision, профиль и настройки в localStorage текущего браузера/origin. Ответ об успехе следует только после записи; при доступности Web Locks операции сериализуются между вкладками. Первый GET создаёт snapshot. Данные не синхронизируются между учениками или устройствами. Поля `saved`, `ranking` и `privateProfile`, а также PATCH-варианты остались в mock-контракте для совместимости ранее сохранённых данных, но пользовательских экранов для них нет. В production `/progress` продолжает реальный сценарий; mock fixture/handlers исключены из сборки.
