# Dependencies

Версии зафиксированы pnpm-lock.yaml, одна пакетная экосистема. Установлены stable dist-tags; TypeScript 5.9.3 выбран вместо несовместимых с tsconfck 6/7. Node.js 22 совместим с Vite 8. Новые зависимости добавляются только при использовании.

## dependencies

| Package                        | Range       | Назначение                                           |
| ------------------------------ | ----------- | ---------------------------------------------------- |
| `@hookform/resolvers`          | `^6.0.1`    | Интеграция формы с Zod                               |
| `@radix-ui/react-alert-dialog` | `^1.2.1`    | Доступное подтверждение завершения                   |
| `@radix-ui/react-select`       | `^2.4.1`    | Dropdown: focus, keyboard, portal и позиционирование |
| `@radix-ui/react-slot`         | `^1.5.0`    | asChild для shadcn-style Button                      |
| `@tanstack/react-query`        | `^5.105.0`  | Server state и mutations                             |
| `@tanstack/react-router`       | `^1.170.46` | Типизированные файловые маршруты                     |
| `class-variance-authority`     | `^0.7.1`    | Варианты Button                                      |
| `clsx`                         | `^2.1.1`    | Составление CSS classes                              |
| `lucide-react`                 | `^1.62.0`   | Единый набор SVG icons                               |
| `react`                        | `^19.3.1`   | Компоненты и rendering                               |
| `react-dom`                    | `^19.3.1`   | Browser root                                         |
| `react-hook-form`              | `^7.91.0`   | Форма подтверждения старта                           |
| `tailwind-merge`               | `^3.7.0`    | Разрешение конфликтов Tailwind classes               |
| `zod`                          | `^4.6.7`    | Валидация API/environment/IndexedDB                  |
| `zustand`                      | `^5.0.16`   | Scoped local journal попытки                         |

Дополнительно для математического пробника: `katex ^0.19.1` — безопасный HTML/MathML и локальные математические шрифты; `@radix-ui/react-dialog ^1.3.1` — мобильная панель вопросов с focus trap и возвратом фокуса. Дополнительная библиотека анимации не требуется: используется CSS с reduced motion.

## devDependencies

| Package                          | Range       | Назначение                                                        |
| -------------------------------- | ----------- | ----------------------------------------------------------------- |
| `@eslint/js`                     | `^10.0.1`   | Базовые ESLint rules                                              |
| `@feature-sliced/steiger-plugin` | `^0.8.0`    | Рекомендованные правила FSD                                       |
| `@playwright/test`               | `^1.64.1`   | Desktop/mobile browser tests                                      |
| `@tailwindcss/vite`              | `^4.3.3`    | Tailwind v4 Vite integration                                      |
| `@tanstack/react-query-devtools` | `^5.105.0`  | Ленивая development-only отладка query cache                      |
| `@tanstack/router-cli`           | `^1.167.46` | Генерация route tree перед typecheck                              |
| `@tanstack/router-plugin`        | `^1.168.48` | File routes и auto code splitting                                 |
| `@testing-library/jest-dom`      | `^7.0.1`    | DOM assertions                                                    |
| `@testing-library/react`         | `^16.3.3`   | Проверки UI через user-facing API                                 |
| `@testing-library/user-event`    | `^14.6.8`   | Клавиатура и пользовательский ввод                                |
| `@types/node`                    | `^22.20.5`  | Типы Node.js 22                                                   |
| `@types/react`                   | `^19.3.0`   | Типы React                                                        |
| `@types/react-dom`               | `^19.3.0`   | Типы React DOM                                                    |
| `@vitejs/plugin-react`           | `^6.1.2`    | React integration                                                 |
| `eslint`                         | `^10.13.0`  | Flat-config lint                                                  |
| `eslint-plugin-react-hooks`      | `^7.1.1`    | Проверка React Hooks                                              |
| `fake-indexeddb`                 | `^6.2.6`    | IndexedDB в unit tests                                            |
| `globals`                        | `^17.13.0`  | Browser/Node globals для ESLint                                   |
| `jsdom`                          | `^30.1.3`   | DOM environment для component tests                               |
| `msw`                            | `^3.0.3`    | Только dev/test HTTP mocks                                        |
| `prettier`                       | `^3.9.10`   | Форматирование                                                    |
| `steiger`                        | `^0.8.0`    | FSD architecture lint                                             |
| `tailwindcss`                    | `^4.3.3`    | CSS utilities и tokens                                            |
| `typescript`                     | `^5.9.3`    | Strict typecheck; 5.9.3 выбран для совместимости Steiger/tsconfck |
| `typescript-eslint`              | `^8.72.1`   | Типизированные strict lint rules                                  |
| `vite`                           | `^8.3.5`    | Dev server и production build                                     |
| `vitest`                         | `^5.0.5`    | Unit/integration runner                                           |

Steiger 0.8 использует deprecated transitive tsconfck 3.1.6; peer compatibility соблюдена. TanStack CLI может выводить upstream CommonJS circular-dependency warning; граф исходников приложения отдельно проверяется и не имеет циклов. Нет подавления TypeScript/ESLint-правил или dependency peer overrides.
