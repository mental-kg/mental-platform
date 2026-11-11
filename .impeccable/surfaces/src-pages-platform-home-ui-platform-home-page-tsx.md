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
  - src/pages/platform-home/ui/account-home.tsx
  - src/pages/platform-home/ui/account-home.css
  - src/pages/platform-home/ui/account-streak.tsx
  - src/pages/platform-home/model/home-directions.ts
  - src/shared/illustrations/index.ts
---

# Account home: illustrated next action in the shared Uxcel shell

Mode: Operate. The 2026-11-10 request creates original editable SVG illustrations and applies the user-selected Uxcel home composition to the real default account dashboard. The established shell and account integration remain. The 2026-11-11 refinement follows two direct user screenshots: it removes the greeting subtitle and checklist, adds a truthful unavailable streak panel, and revises the primary card. The latest user correction removes the separate trial-format section and explicitly requests Uxcel-like home radii of 24px for cards and 12px for art stages and buttons. This brief supersedes the earlier history-first and paired-trial home compositions; shared account rules below continue to apply.

## Direction contract

THESIS: A Uxcel-style learner home makes the next real preparation action clear, supported by original editable vector illustrations requested by the user.

OWN-WORLD: Inherit Mental colors, local Google Sans, 257px sidebar, 30px workspace insets and white button labels. Home cards use 24px corners, controls and art stages use 12px corners under the latest direct user override of the earlier home 12px/8px treatment, with restrained borders and pale neutral art stages. Original flat SVG objects share a 240×180 canvas, rounded 3px dark contours and a limited palette; no embedded raster or borrowed Uxcel artwork. Auxiliary illustration colors remain inside the artwork.

STORY: The student resumes a confirmed active trial or chooses a new one, explores the five ORT sections, and sees actual account preparation and results. No lessons, streak, rankings or completion percentages are invented. Answered-question progress is shown only from active sections and matching metadata. The first-step badge is now reserved; the existing lightning decorates an explicitly unavailable streak panel without inventing activity.

FIRST VIEWPORT: A compact personal greeting without a subtitle above a wide left column and 300px right rail with a 30px gap. The left starts with a horizontal next-action card with equal image/text columns, the label «Пробник ОРТ» and two full static background layers behind the foreground article. Three illustrated direction previews expand to five directly after the primary card; the separate «Пробники ОРТ» section is removed. The right starts with an unavailable streak panel, the student's goal and confirmed access. Recent attempts follow the directions. Mobile retains the primary action first and places the rail after the main content.

FORM: Code-led adaptation of the user-selected Uxcel home, refined by the two direct screenshots supplied on 2026-11-11. A dedicated `home-next-stack` wrapper owns two full rounded background layers behind the primary article, preserving its foreground border. The layers are static, not an interactive deck. The primary card has 24px padding; its art stage uses 4:3 aspect ratio and 240px minimum height, with artwork capped at 240px wide. Reference: https://mobbin.com/screens/de53d532-f4ae-4d3a-a132-c601b845704b; canonical local evidence: [Uxcel home](../review/uxcel-home/uxcel-reference.webp). At 1101–1300px, the rail is 270px, the column gap is 24px, next-action columns use 0.85:1.15 with 14px padding and directions use two columns. At 900px and below, the main layout becomes one column and rail cards use two columns. At 600px and below, the next action and rail stack; the primary card uses 12px padding and its art stage has 168px minimum height with auto aspect ratio; directions use two columns until 390px, then one. Controls have a 44px minimum height on mobile. The image keeps its 4:3 proportions even when the narrow-screen art stage changes ratio.

INTERACTION: Cookie-authenticated `GET /mock-exam/attempts/active` determines whether the main action resumes an in-progress trial; an error remains a retry state. `GET /mock-exam/exams` supplies available variants, duration and question count. Direction previews are editorial descriptions, not published courses: links open bank topics only when the matching section has questions, otherwise they open the trial catalog. The expand control exposes `aria-expanded`. The next-action progress is the rounded sum of section `answered_count` divided by matching metadata `question_count`, capped at 100%; it is absent without those inputs and is not a timer. Access comes from entitlements. `AccountStreak` renders seven dates starting at the local day captured on mount, with a neutral current-day highlight and `aria-current="date"`. Streak and savers have no API: the panel, its day labels and its native details disclosure explicitly say data are unavailable. Savers are a dash; no streak counts, completed-day marks or checklist checks are fabricated. Image movement is limited to a 3px rise on direction hover/focus-within and is disabled for reduced motion.

FINISH: The final home-card reviewer returned SHIP after confirming the latest implementation: 24px card and 12px art/control radii, a continuous foreground border, and full background layers beneath it. The final tablet and compact-width confirmation verified that `width: 100%; min-width: 0` prevents art overlap while preserving the 24px/16px column gaps. This verdict applies only to the final capture set in `uxcel-home-final`, including the refreshed tablet and compact captures; it does not re-certify earlier capture directories. Streak and saver tracking remain unavailable because the account API supplies neither. Screenshot evidence uses intercepted HTTP responses, not a live student’s data; automated validation status belongs to the implementation report.

## Shared account and shell rules

The shared platform shell retains Sky blue, white, Hot Pink, local Google Sans and supplied Kimi. It pairs Kimi with mental.kg and uses neutral gray active navigation. White text and icons on blue/pink controls retain the approved global behavior. Scoped shell radii remain 24px/12px/8px; the current home explicitly uses 24px cards and 12px art stages and buttons per the latest user request.

Six working sidebar links and three disabled placeholders retain three groups: Главная, Сохранённые, Рейтинг; Мой план, Курсы, Практика, Пробные тесты; Мой прогресс, Настройки. The standalone Сохранённые, Рейтинг, Профиль and Настройки pages are removed. The 64px navbar contains bank-section search, subscription or confirmed Premium, the trial link and the static server-profile avatar. Navigation rows remain 36px. No mock streak, lesson count, score or homework appears in this mode.

`PlatformLayout` owns the shared sidebar/navbar and Outlet. It wraps every account route and eligible signed-in `/probniki`, `/ort` and `/ort/result/*` pages. Guests, login and active exam workspaces retain their dedicated layouts. Full-width content and navbar use 30px insets. At 1100px and below navigation becomes the shared modal drawer. The topic catalog stacks at 900px; at 600px history actions and subject choices stack. Profile forms retain readable internal widths.

`GET /me` supplies account identity. Settings PATCH only changed name, grade, goal and subjects; masked contacts are read-only. Success uses the returned profile; failures preserve entered values. Paginated account history opens an attempt or result without guest-history fallback. Bank sections and topics are metadata, not playable lessons. Homework and practice show unavailable states and link to trials until their backend capabilities exist. Search distinguishes loading, errors and no matches. Empty history is distinct from a failed request. Training scores never claim official ОРТ standing.

## Evidence and boundaries

The account behavior and three-flag development-demo boundary are recorded in [platform-account.md](../../docs/platform-account.md). The legacy lesson/practice/streak composition is unchanged and available only with all of `VITE_ENABLE_LEARNING_DEMO`, `VITE_ENABLE_AUTH_MOCKS` and `VITE_ENABLE_MOCKS` set to true in development. Its user-supplied lightning asset remains unchanged and is also reused in the account’s explicitly unavailable streak panel; demo streak data do not populate the live account.

The 14 editable SVG sources live in `src/shared/illustrations`; eight are integrated and six reserved for later screens, including `badge-first`. The reused page-local lightning is outside this 14-file set. The [source guide](../../docs/illustrations.md) maps their purpose. The [editable contact sheet](../../docs/assets/mental-illustrations.svg) includes all 14. The local [source archive](../review/uxcel-home/mental-illustrations-source.zip) is a delivery convenience and is not a production dependency.

Current home capture set: [desktop](../review/uxcel-home-final/desktop.png), [active attempt](../review/uxcel-home-final/desktop-active.png), [tablet](../review/uxcel-home-final/tablet.png), [compact desktop](../review/uxcel-home-final/compact.png), [mobile](../review/uxcel-home-final/mobile.png), [narrow](../review/uxcel-home-final/narrow.png). The unchanged asset contact sheet is shown in [illustrations](../review/uxcel-home/illustrations.png). Existing non-home evidence remains in `../review/account-platform/`: desktop/mobile settings, courses and trials. Captures and intercepted-HTTP frontend tests do not establish successful live login or live completion with a real account.

[DESIGN.md](../../DESIGN.md) records the reusable visual grammar; `platformSurface`, `accountHome` and `illustrations` in the sidecar record the shell, home adaptations and editable assets. Navigation remains owned by `features/platform-navigation` and app layout/styles. Validation status belongs to the implementation report.
