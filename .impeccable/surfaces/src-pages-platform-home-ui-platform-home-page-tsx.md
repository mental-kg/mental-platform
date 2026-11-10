---
version: 1
slug: src-pages-platform-home-ui-platform-home-page-tsx
primary_target: src/pages/platform-home/ui/platform-home-page.tsx
related_targets:
  - src/pages/platform-home/ui/platform-home-shell.css
  - src/pages/platform-home/ui/platform-today.tsx
  - src/pages/platform-home/ui/ort-preparation.tsx
  - src/pages/platform-home/ui/platform-sidebar.tsx
  - src/pages/platform-home/ui/platform-topbar.tsx
  - src/pages/platform-home/ui/home-topbar-actions.tsx
  - src/pages/platform-home/ui/home-streak.tsx
  - src/pages/platform-home/model/today-plan.ts
---

# Home: Uxcel shell and real study activity

Mode: Operate. Scope: `/` and its `/dashboard` alias only. The supplied Uxcel screenshot pins this home variant: 224px sidebar, 64px desktop navbar, 36px navigation rows, 24px major cards and 12px controls. Other surfaces retain their established visual rules.

## Direction contract

THESIS: Let the student find the next lesson, choose a short practice and see actual study activity in the reference shell.

OWN-WORLD: Existing Sky blue #0593C6, white #FCFFFF and Hot Pink #D83995 remain. The user explicitly requires white text on primary backgrounds for this home variant. The supplied Kimi icon is paired with the text mental.kg in local Google Sans; the active sidebar item uses neutral gray. These scoped requirements override the global dark primary foreground and icon-only branding on the home surface.

FIRST VIEWPORT: Nine sidebar entries form three groups: Главная, Сохраненные, Рейтинг; Курсы, Домашка, Практика, Пробные тесты; Мой прогресс, Настройки. Сохраненные and Рейтинг are disabled placeholders approved by the user, with no fabricated routes. The navbar combines search, the existing subscription destination, actual streak and completed-lesson counts, public trials, an upcoming-homework popover and profile. The compact greeting leads directly into the next-lesson card, practice selection and directions. The right rail contains the streak card, lesson goal and homework.

FORM: A content container up to 1080px sits beside the sidebar, with a 344px right rail and 48px gap; the narrower desktop rail is 320px. At 1100px the sidebar becomes a modal drawer. At 800px the main columns stack, and at 600px the rail cards stack individually with 20px page gutters. The activity-label row wraps for seven active-day dots on narrow screens. The motivation sentence, learning tabs, both All Topics links, sidebar demo footer and home result disclaimer are removed by request.

INTERACTION: Search and practice keep their real destinations. The first unfinished lesson is recommended; completed material can be repeated. Native details reveal the streak explanation and up to three incomplete homework links. Streak counts consecutive local calendar dates with positive activity minutes; yesterday's series remains until the first activity today. The seven dated markers are anchored to the current series. Blue dots count active dates in that displayed window; they are not freeze credits. The supplied lightning SVG is reused unchanged beside the streak and in the navbar. Completed-lesson and activity counts come from existing learning data, with no invented balances, discounts or referral currency.

## Evidence and boundaries

The scoped [reference contract](../review/home-uxcel-refinement.md) records the supplied screenshot and implementation evidence. Current captures: [desktop](../review/uxcel-home-desktop.png), [mobile](../review/uxcel-home-mobile.png), [narrow mobile](../review/uxcel-home-narrow.png), [menu](../review/uxcel-home-menu.png) and [homework popover](../review/uxcel-home-notifications.png). The page-local asset is `src/pages/platform-home/ui/assets/lightning-streak.svg`; no new raster asset is introduced.

[DESIGN.md](../../DESIGN.md) and its sidecar record this as a home-only override. This visual refinement does not define or change authentication, API contracts, timers or persistence. Validation status belongs to the implementation report, not this brief.
