# Mental Academy engineering rules

## Shell

Всегда используйте RTK, включая первую команду: `rtk git status`, `rtk ls`, `rtk proxy rg`, `rtk proxy cat`, `rtk proxy pnpm ...`. Инструкции читать полностью. Не заменять ошибки повторным запуском ради формата вывода. Сохранять pnpm и единственный pnpm-lock.yaml.

## Architecture

- FSD: app → pages → features → entities → shared. Никаких импортов вверх, page→page, feature→feature или entity→entity.
- App/shared — сегменты без slices. Между slices только public API `index.ts`; внутри — относительные импорты. Нет barrels всего слоя и deep imports чужих slices.
- Не создавать processes/widgets/пустые папки без обоснования. Локальные page components остаются в page.
- Shared не содержит бизнес-правил, маршрутов экзамена или фикстур.
- Routes только в `src/app/routes`; routeTree.gen.ts генерируется, не редактируется. Router plugin перед React plugin, autoCodeSplitting сохранять.
- MSW и fixtures разрешены только в tests. Dev и production используют серверные API. Production должен проходить isolation check.

## Code and naming

TypeScript strict, unknown на внешних границах, Zod validation. Запрещены any, ts-ignore, eslint-disable, выключение архитектурных правил ради прохождения проверок. Файлы/каталоги kebab-case, компоненты PascalCase, функции camelCase. Стиль задаёт Prettier. Никаких новых зависимостей без реального использования.

TanStack Query — server state; Zustand только scoped local exam journal. Не переносить query cache в singleton store. Таймер основан на серверных timestamps и performance.now, не доверять локальным Date.now. Не передавать answer key в production.

## Reliability

UI → IndexedDB commit → versioned API PUT → durable ACK. Не удалять новое pending старым ACK. Сохранять идемпотентность и безопасные retry. При storage error не заявлять «сохранено». Web Lock должен корректно очищаться в Strict Mode. Официальные результаты и авторизация — серверные обязанности.

HTTP через shared/api, AbortSignal и timeout обязательны. Не логировать body/cookie/token/stack; не хранить auth-токены в localStorage. Любое изменение контракта обновляет docs/api-contract.md и затронутые тесты.

## Validation

Через RTK выполнить:

```sh
rtk proxy pnpm typecheck
rtk proxy pnpm lint
rtk proxy pnpm architecture:check
rtk proxy pnpm format:check
rtk proxy pnpm test
rtk proxy pnpm test:e2e
rtk proxy pnpm build
```

Тестировать реальные переходы, гонки ACK, reload/reconciliation, offline/reconnect, deadline, storage failure и double finish. E2E — desktop + mobile. Не утверждать, что проверка пройдена, если её не запускали. Core Web Vitals заявлять только после измерений. После изменений обновлять README/docs и не называть MSW полноценным backend.

## Brand invariants

Короткий и полный пробники на `/ort` и `/probniki` работают через существующий API `/mock-exam`. Банк вопросов, ключи, дедлайны и результат принадлежат серверу. Тестовые ответы ОРТ разрешены в `tests/` и исключены из сборок приложения. Приложение использует только серверные учебные данные. Учебные fixtures и тестовые ключи находятся в tests и исключаются из сборки. Старые `/learning` и `/mock-exams` не восстанавливаются.

Учебная платформа, `/login`, `/ort` и `/probniki` используют компактную композицию кабинета по Uxcel и оформление элементов из консультации mental.kg. Sky blue #0593C6 обозначает прогресс, белый #FCFFFF задаёт основу, Hot Pink #D83995 задаёт семейство основных действий и акцентов. Кнопки имеют форму капсулы, поля и варианты ответов имеют радиус 14px. Google Sans для всего текста интерфейса, включая заголовки и controls; веса 400–600, шрифты только локальные с OFL notice. В брендовых позициях и favicon — только предоставленная иконка Мики `shared/branding/logos/miki-sky-blue.svg`, без wordmark mental. `@mental-academy/ui` удалён; использовать локальные компоненты `shared/ui`. В навигации действуют «Сохранённые» (`/saved`) и «Настройки» (`/settings`). Мобильная навигация использует modal drawer; поиск открывает реальные учебные материалы. Токены в app/styles/tokens.css; система и границы адаптаций — DESIGN.md, docs/brilliant-design-system.md и docs/platform-account.md.

## UX/UI и тексты

- Для заливки главного действия использовать `--action` (`#D0348E`) с белыми текстом и иконками. Для прогресса использовать `--primary` (`#0593C6`). Для выбора и фокуса использовать соответствующие `--selection-*` и `--ring`. Подписи плоские, без тени и обводки.
- Mental Pink `#D83995` использовать для акцентов внимания. Пример — значок таймера в последнюю минуту раздела ОРТ.
- Для новых экранов и изменений интерфейса читать `docs/ux-ui-guidelines.md`. Визуальные источники — DESIGN.md, страница консультации mental.kg и согласованный Uxcel-референс для компоновки кабинета. При работе с текстом также читать `.agents/skills/duolingo-ux-reference/references/ux-writing.md` и `references/writing-mechanics.md`; этот справочник используется только для ясности текстов, а не как источник визуальной системы.
- Порядок решений: прямое задание пользователя → эти инженерные и брендовые правила → `docs/ux-ui-guidelines.md` → исходный справочник. Визуальные токены брать из `src/app/styles/tokens.css`, компоненты форм и кнопок из `shared/ui` там, где они подходят. Не переносить фирменные цвета, шрифты, персонажей и названия Duolingo.
- Тексты интерфейса писать по-русски, коротко и конкретно: действие на кнопке, следующий шаг при ошибке, реальный результат при успехе. Не обещать авторизацию, сохранение, оплату или официальный результат до подтверждения соответствующим источником.
