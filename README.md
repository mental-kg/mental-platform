# mental

Учебная платформа и публичные пробники ОРТ. Dev и production получают учебное содержимое и данные аккаунта из API. Тестовые ответы используются только автоматическими тестами.

## Запуск

Нужны Node.js 22.12+, pnpm 10.28.2 и браузер с IndexedDB и Web Locks. Для команд в проекте установите RTK (`brew install rtk` на macOS) и проверьте `rtk --version`. [Установка RTK](https://github.com/rtk-ai/rtk#installation).

```sh
rtk proxy pnpm install --frozen-lockfile
rtk proxy pnpm dev
```

По умолчанию Vite проксирует запросы через /auth-api и /backend-api на https://api.mental.kg/api/v1. При необходимости укажите адреса в .env.local по образцу [.env.example](.env.example). Вход подтверждается серверной cookie и GET /me.

- **Мой план** — задачи, проверка ответов и подтверждение завершения через /study-plan. При пустом списке можно перейти к пробнику. Стартовый набор, если он приходит, определяет сервер.
- **Курсы** — каталог, занятия и итоговые проверки через /courses и /lessons. Ответы в конце занятия проверяет /learning/activities/complete.
- **Практика** — наборы, попытки, проверка и разбор через /practice. Повтор ошибок в открытой тренировке использует полученный серверный разбор.
- **Мой прогресс** — цели, динамика тренировочных баллов, статистика и история из API аккаунта.
- **Подписка** — серверный статус, действующие тарифы и расчёт промокода. Путь оформления задаётся через `VITE_SUPPORT_URL`, эквайринг пока не подключён.
- **Сохранённые и настройки** — закладки, профиль, настройки занятий и безопасность аккаунта.
- **Пробные тесты** (`/probniki`) — список короткого и полного ОРТ в кабинете ученика, продолжение текущей попытки и переход к истории. Публичный маршрут `/ort` обслуживает гостевой сценарий. Оба используют `/mock-exam`. IndexedDB хранит очередь ответов для повторной отправки. Сервер считает тренировочный балл.

## Проверки

```sh
rtk proxy pnpm typecheck
rtk proxy pnpm lint
rtk proxy pnpm architecture:check
rtk proxy pnpm format:check
rtk proxy pnpm test
rtk proxy pnpm test:e2e
rtk proxy pnpm build
```

Через Codex запускайте команды с RTK, например `rtk proxy pnpm test`. Для локального E2E нужен Chromium Playwright (`rtk proxy pnpm exec playwright install chromium`). Playwright поднимает стандартный dev-сервер и перехватывает API внутри тестов. Production-сборка проверяется на отсутствие фикстур, mock worker и демо-режима.

## Документы

- [Контракт API](docs/api-contract.md)
- [Мой план](docs/study-plan.md)
- [Занятия курса](docs/course-learning.md)
- [Пробники ОРТ](docs/diagnostic-ort.md)
- [Кабинет](docs/platform-account.md)
- [События воронки](docs/analytics.md)
- [Мики](docs/miki.md)
- [Инженерные правила](AGENTS.md)
- [Дизайн-система](DESIGN.md)
- [Выкладка](docs/deploy.md)

Ошибки production отправляются в собственный `/client-errors`: глобальные ошибки, router boundary и HTTP 5xx без тела ответа. SHA берётся из `VITE_BUILD_SHA`, затем из Git; без metadata используется `0000000`. Сборка из архива поддерживается. Данные очищаются на клиенте и сервере, query/hash не передаются. В dev/tests отправки нет.
