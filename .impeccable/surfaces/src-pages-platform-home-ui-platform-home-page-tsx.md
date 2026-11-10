---
version: 1
slug: src-pages-platform-home-ui-platform-home-page-tsx
primary_target: src/pages/platform-home/ui/platform-home-page.tsx
related_targets:
  - src/app/layout/platform-layout.tsx
  - src/app/layout/session-layout.tsx
  - src/app/layout/public-exam-layout.tsx
  - src/app/styles/platform-shell.css
  - src/features/platform-navigation/ui/platform-sidebar.tsx
  - src/features/platform-navigation/ui/platform-topbar.tsx
  - src/features/platform-navigation/ui/account-topbar-actions.tsx
  - src/pages/platform-home/ui/account-platform-page.tsx
  - src/pages/platform-home/ui/account-profile.tsx
  - src/pages/platform-home/ui/account-platform.css
---

# Account: real profile and shared Uxcel shell

Mode: Operate. The 2026-11-10 request connects the actual backend account and extends the approved home navigation across the platform. It is an extension of the incumbent composition. Desktop sidebar increases from 224px to 257px; navbar remains 64px and navigation rows remain 36px. Content expands to the available width with 30px padding.

## Direction contract

THESIS: Let the student see their own preparation account, resume or review a trial, and edit the profile with a confirmed server response.

OWN-WORLD: Existing Sky blue #0593C6, white #FCFFFF, Hot Pink #D83995, local Google Sans and supplied Kimi remain. The shared platform shell pairs Kimi with mental.kg and uses neutral gray active navigation. White text and icons on blue/pink controls retain the previously approved global behavior. Scoped radii remain 24px/12px/8px, while explicit account cards retain their existing 12px radius.

FIRST VIEWPORT: Nine sidebar entries retain three groups: Главная, Сохраненные, Рейтинг; Курсы, Домашка, Практика, Пробные тесты; Мой прогресс, Настройки. Сохраненные and Рейтинг remain disabled placeholders. The navbar contains bank-section search, subscription or confirmed Premium, the trial link and the server-profile avatar. The home greets the actual account and presents recent attempts beside grade, subjects and access. No mock streak, lesson count, score or homework appears in this mode.

FORM: `PlatformLayout` owns the shared sidebar/navbar and Outlet. It wraps every account route and eligible signed-in `/probniki`, `/ort` and `/ort/result/*` pages. Guests, login and active exam workspaces retain their dedicated layouts. The full-width content and navbar use 30px insets. The account home has a 300px preparation column and 30px gap; account home and topic catalog stack below 900px. Below 1100px navigation becomes the shared modal drawer. Below 600px history actions and subject choices stack. Profile forms retain readable internal widths.

INTERACTION: `GET /me` supplies account identity. Settings PATCH only changed name, grade, goal and subjects; masked contacts are read-only. Success uses the returned profile; failures preserve entered values. Paginated account history opens an attempt or result without guest-history fallback. Bank sections and topics are metadata, not playable lessons. Homework and practice show unavailable states and link to trials until their backend capabilities exist. Search distinguishes loading, errors and no matches. Empty history is distinct from a failed request. Training scores never claim official ОРТ standing.

## Evidence and boundaries

The account behavior and three-flag development-demo boundary are recorded in [platform-account.md](../../docs/platform-account.md). The legacy lesson/practice/streak composition is available only with all of `VITE_ENABLE_LEARNING_DEMO`, `VITE_ENABLE_AUTH_MOCKS` and `VITE_ENABLE_MOCKS` set to true in development. Its user-supplied lightning asset remains unchanged; it does not populate the live account.

Current capture set: [desktop home](../review/account-platform/desktop-home.png), [mobile home](../review/account-platform/mobile-home.png), [desktop settings](../review/account-platform/desktop-settings.png), [mobile settings](../review/account-platform/mobile-settings.png), [desktop courses](../review/account-platform/desktop-courses.png), [mobile courses](../review/account-platform/mobile-courses.png), [desktop trials](../review/account-platform/desktop-trials.png), [mobile trials](../review/account-platform/mobile-trials.png). Captures and intercepted-HTTP frontend tests do not establish successful live login or live completion with a real account.

[DESIGN.md](../../DESIGN.md) and the `platformSurface` sidecar extension record the shared shell. Source ownership moved from page-local navigation to `features/platform-navigation` and app layout/styles. No new raster asset or identity redesign is introduced. Validation status belongs to the implementation report.
