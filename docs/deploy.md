# CI/CD и выкладка на app.mental.kg

## Проверки (`.github/workflows/ci.yml`)

На каждый pull request и push в `main`:

- аудит боевых зависимостей (`pnpm audit --prod`, high и выше блокирует);
- `format:check`, `lint`, `architecture:check`, `test`;
- `build` с боевым адресом API (в сборку не должны попасть моки, это проверяет `scripts/check-production.mjs`);
- Playwright (Chromium, desktop и Pixel 7): обычный dev-сервер, подмена HTTP-ответов выполняется внутри тестов. В CI упавший тест повторяется один раз, трассы падений остаются в артефактах запуска.

## Выкладка (`.github/workflows/cd.yml`)

После зелёного `ci` на push в `main` workflow `cd` автоматически собирает и выкатывает тот же коммит. Ручной запуск остаётся: **Actions → cd → Run workflow**, ветка `main`, галочка `deploy`. Без галочки workflow только собирает и сохраняет архив `app-dist`.

Сборка берёт адреса из переменных репозитория (Settings → Variables), по умолчанию `https://api.mental.kg/api/v1`. Все `VITE_*` публичные, секреты туда не класть.

Выкладка идёт через окружение `production` (секреты `DEPLOY_HOST`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`) и серверную дверь `mental-deploy-gate` (`deploy app <sha>`, код в репозитории `mental-platform`, `deploy/server/`). Дверь проверяет архив, кладёт его в `/opt/services/mental-app/releases/<время>-<коммит>` и атомарно переключает ссылку `current`. Хранятся три последние версии. После выкладки workflow проверяет, что `https://app.mental.kg/` и `/probniki` отвечают 200, и шлёт уведомление в Telegram-бот Mental.

Caddy отдаёт `current` со SPA fallback на `index.html`; `/assets/*` кэшируется на год, остальное `no-cache`. Путь `/api/*` на этом домене отвечает 404: API живёт на `https://api.mental.kg`.

Сборка и архив больше не содержат /demo. В конфигурации Caddy можно убрать старый обработчик /demo/* или перенаправить его на /probniki.

## Откат

Самый простой путь: запустить `cd` с `deploy` на нужном прошлом коммите `main` (через revert). Быстрый ручной откат на сервере делает администратор: переключить `current` на прошлую папку в `releases/`.
