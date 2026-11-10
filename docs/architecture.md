# Frontend architecture

## Решения и границы

FSD: `app → pages → features → entities → shared`. Слои `processes` и `widgets` не созданы: общей бизнес-композиции для widgets здесь нет. `app` и `shared` состоят из сегментов, остальные слои — из slices. Страницы названы `intro`, `session`, `result`, чтобы не дублировать общий префикс и проходить рекомендованное правило Steiger.

```text
src/
  app/
    bootstrap/          Application, QueryClient, devtools
    layout/             Общая оболочка приложения
    mocks/              Только development: MSW, фикстуры и demo storage
    routes/             Тонкие файловые маршруты
    styles/             Tailwind v4 и брендовые CSS tokens
    main.tsx            Bootstrap и обработка глобальных ошибок
    router.ts           Типизированный router
    routeTree.gen.ts    Автоматически сгенерированный route tree
  pages/
    intro/              Описание, активная попытка, композиция старта
    session/            Загрузка попытки и вопросов, композиция ExamWorkspace
    result/             Получение и отображение результата
  features/
    take-exam/
      model/            Контроллер, журнал, reconciliation, countdown, lifecycle
      ui/               StartExam, ExamWorkspace и локальные части интерфейса
      index.ts          Публичный API сценария
  entities/
    exam/               Метаданные экзамена, Zod и queryOptions
    question/           Схема, endpoint, queryOptions и QuestionCard
    exam-attempt/       Ответы, попытка, результат, endpoints и queryOptions
  shared/
    api/                Fetch transport, ошибки и bounded retry policy
    config/             Zod-валидация environment
    branding/           SVG-логотипы, локальные шрифты и лицензии
    lib/classes/        Объединение CSS classes
    lib/storage/        Небольшие технические IndexedDB primitives
    ui/                 Button, ConfirmDialog, states, ErrorBoundary
scripts/                Проверки imports/cycles и production isolation
tests/                  Setup, API integration и Playwright
public/                 MSW service worker, только development
```

Каждый slice имеет небольшой `index.ts`. Чужие slices импортируются только через него. Внутри slice используются относительные импорты. Глобальных layer barrels нет. `shared/lib` содержит именованные библиотеки, каждая со своим public API. Бизнес-модели не импортируют друг друга: связи по ID и композиция живут в feature. Прямых feature→feature и page→page импортов нет.

Steiger работает со всеми рекомендованными правилами, без исключений. Дополнительный скрипт на TypeScript AST проверяет локальные статические и динамические imports, направления зависимостей, public API и циклы. Тестовые файлы исключены только из графа runtime cycles, не из ESLint/typecheck/Steiger.

## API и state

`shared/api/request` отвечает только за HTTP: base URL, credentials, AbortSignal, timeout 12 секунд, JSON, валидация, классификация ошибок. Он не логирует тела запросов, cookie, ответов или stack traces. Endpoint-функции находятся в entity `api`; queryOptions задают ключи, staleTime и lifecycle. Транспорт не содержит экзаменационных endpoints.

TanStack Query хранит серверные снимки. Метаданные свежи 5 минут, immutable вопросы/результат — до удаления кеша; `gcTime` по умолчанию 5 минут. Попытка всегда stale, обновляется каждые 30 секунд и при возврате в окно. Запросы 401/403/404/409/410 не повторяются автоматически; transient queries имеют максимум 2 повтора. Mutations по умолчанию без retry. Создание использует useMutation с устойчивым ключом. Очередь ответов управляет собственным повтором идемпотентных PUT: обычный mutation retry не заменяет durable outbox.

Zustand создаётся для одной открытой попытки. Store содержит **локальный рабочий журнал**, статус сохранения и завершения. Серверный query cache не копируется как глобальный store; snapshot нужен один раз для reconciliation. Подписки селективные, отсчёт времени изолирован от вопроса. React state используется для формы, режима загрузки, диалога и состояния таймера.

## Durable outbox

1. `choose` синхронно обновляет UI и повышает sequence текущего вопроса.
2. Снимок ответов и pending сохраняется одной IndexedDB transaction. Записи сериализованы; сеть не начинается до commit.
3. Единственный sync-loop отправляет pending PUT. Повтор использует тот же `(attemptId, questionId, sequence, optionId)`.
4. ACK удаляет pending только при совпадении текущей версии. Более новый выбор не теряется из-за старого ACK.
5. ACK также фиксируется на диске. Если вкладка закрылась до записи ACK, повторный PUT безопасен.
6. Network/timeout/5xx оставляют очередь; повтор при `online`, затем каждые 10 секунд, пока вкладка открыта. 4xx останавливают автосинхронизацию и требуют действия пользователя.
7. Ошибка IndexedDB не маскируется: UI показывает «Не сохранено», не отправляет недолговечные изменения и предлагает повторить запись.

При восстановлении серверные версии сравниваются с локальными. Новые локальные версии остаются в pending, подтверждённые/более новые серверные берутся с сервера. Равные sequence с конфликтующим содержимым требуют серверной политики 409 при отправке; серверный snapshot является авторитетным при восстановлении. Журнал другой попытки не используется.

Web Lock ограничивает редактирование попытки одной вкладкой origin. Захват допускает краткое ожидание cleanup React Strict Mode; другая активная вкладка даёт явную ошибку. Освобождение ждёт завершения текущих операций. Это клиентская защита UX, не серверная авторизация. Вторая независимая установка/браузер требует серверного контроля доступа и версий.

После успешного finish локальный журнал удаляется; ошибка cleanup не отменяет подтверждённое сервером завершение. Локальный журнал хранит только ответы, pending, текущий индекс и случайный finish key — никаких auth-токенов. IndexedDB не защищает от XSS. Очистка данных браузера приводит к потере неподтверждённых ответов. Нужны production CSP, проверка зависимостей и согласованный retention policy перед сбором реальных данных.

## Время и завершение

При чтении попытки фиксируются `serverNow`, `expiresAt`, `performance.now()` получения ответа. Отсчёт использует монотонное elapsed time. Перевод системных часов не продлевает текущую попытку; reload получает свежие серверные часы. Сетевая задержка и поведение performance timer во время sleep могут дать небольшую погрешность отображения: реальный дедлайн всегда проверяет backend.

Кнопка завершения открывает Radix AlertDialog. Контроллер замораживает ответы, дожидается outbox и вызывает идемпотентный finish с expectedSequences. Одновременные вызовы разделяют Promise; retry использует сохранённый finish key. Если сеть недоступна, результат не выдумывается.

При истечении времени блокируется выбор и выполняется завершение с принятыми сервером ответами; поздние offline-ответы не становятся официальными. Если сервер недоступен, показывается ошибка и кнопка повторного получения результата. Сам backend обязан финализировать истёкшие попытки независимо от открытого браузера.

## Routing и ошибки

TanStack file routes в `src/app/routes`. Vite router plugin идёт **перед React plugin**, включён `autoCodeSplitting`. `routeTree.gen.ts` генерируется CLI/plugin, не редактируется вручную. Файл с `$attemptId_.result` использует соглашение non-nested route: результат не монтирует экран прохождения. URL остаётся `/exam/ort/:attemptId/result`. Navigation/params проверяются TypeScript.

Root route рендерит только `Outlet` и задаёт обработку ошибок. Pathless layout `_public` объединяет каталог `/probniki`, `/ort`, `/exam/*` и `/exams/*` под собственной оболочкой `app/layout/public-exam-layout.tsx`. `/` перенаправляет на `/probniki` с replace; `/components` остаётся вне публичной оболочки. URL попыток и результатов, протокол API и локальное хранилище сохранены. Будущая платная платформа не должна наследовать `_public`: её layout и серверный контроль подписки подключаются отдельно. Необязательный `VITE_PLATFORM_URL` валидируется Zod и используется только как внешняя ссылка, без клиентской имитации доступа по подписке. Query errors отображаются локально, router boundary ловит ошибки страницы, React boundary защищает bootstrap. Глобальные `error` и `unhandledrejection` дают общий безопасный banner; сырые сообщения не показываются. Внешнего error-reporting endpoint пока нет.

## UI и performance

Tailwind v4 через официальный Vite plugin. В `shared/ui` — локальные shadcn-style Button и AlertDialog на Radix, только необходимые части. `components.json` фиксирует aliases. Цвета/contrast, spacing, focus, reduced motion и responsive правила описаны в DESIGN.md. Google Sans раздаётся локально с OFL notice (см. fonts.md). Переданные SVG находятся в shared/branding и импортируются через public API. Растровых ассетов и тяжёлых библиотек графиков нет.

Bundle содержит отдельные route chunks. Вопросы и правильные ответы demo исключаются из production; build-скрипт проверяет это. Размеры сборки не доказывают LCP/INP/CLS. Перед публичным выпуском нужны mobile CPU/network профилирование и измерения на реальном устройстве.

## Как добавить функциональность

1. Уточните контракт и владельца серверных данных; добавьте schemas на границе.
2. Используйте существующую entity или создайте обоснованную новую. Не вводите глобальный store заранее.
3. Держите одноразовую композицию внутри page. Feature выделяйте для самостоятельного бизнес-действия.
4. Добавьте тонкий route и явный public API; запустите генератор маршрутов.
5. Покройте отказные сценарии и критические переходы; используйте существующий API/MSW протокол.
6. Запустите typecheck, lint, architecture, tests, e2e, build и format:check.

Официальные ориентиры: [FSD layers](https://feature-sliced.design/docs/reference/layers), [TanStack code splitting](https://tanstack.com/router/latest/docs/guide/code-splitting), [Tailwind Vite integration](https://tailwindcss.com/docs/installation/using-vite).
