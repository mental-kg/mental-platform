---
version: 1
slug: src-app-layout-shell-tsx
primary_target: src/app/layout/platform-layout.tsx
related_targets:
  - src/app/layout/session-layout.tsx
  - src/app/layout/public-exam-layout.tsx
  - src/app/styles/platform-shell.css
  - src/features/platform-navigation/ui/platform-sidebar.tsx
  - src/features/platform-navigation/ui/platform-topbar.tsx
  - src/app/styles/global.css
  - src/app/styles/components.css
  - src/app/styles/redesign.css
  - src/app/styles/tokens.css
  - src/shared/ui/learning-controls.tsx
---

# Shared platform and public exam shell

Mode: Operate. The user approved a full Uxcel-inspired redesign on 10 November 2026, including the student platform, login and public exams. Latest user requirements override earlier visual directions: Sky blue #0593C6, white #FCFFFF, Hot Pink #D83995 for attention, local Google Sans 400–600 and the supplied Kimi icon alone, without a wordmark. Blue and pink buttons use white #FFFFFF text and icons, with only one brand accent per control. Browser text selection uses white on Sky blue globally; links and soft selected controls retain #00668B. Local shared/ui components replace mental/ui.

## Direction contract

THESIS: A consistent, quiet interface across learning, login and exams keeps the next action visible.

FORM: Shared local buttons, fields, answer controls, chips and surfaces use the current tokens. Kimi remains the supplied brand mark; the approved platform shell pairs it with mental.kg. Google Sans is the sole UI family. Flat cards and fine boundaries replace raised edges and pill-shaped primary actions.

SURFACES: The student platform uses one app-owned sidebar and search topbar across all account pages. Desktop sidebar is 257px, navbar is 64px, and full-width content has 30px padding. Navigation becomes a modal drawer below 1100px. Eligible signed-in accounts also use this shell on `/probniki`, `/ort` and `/ort/result/*`; guests retain the public header. Active exams retain their focused workspace and timer. Login centers a single panel up to 380px on desktop and mobile, with centered Kimi and heading, left-aligned field labels and a lower guest-trial link. The story and upper trial link are removed.

INTERACTION: Native controls, visible focus, semantic current states, modal navigation and reduced motion remain. The default account uses validated backend profile, access, history and bank metadata. Missing lessons/homework/practice endpoints produce unavailable states, not seeded activity. The local learning demo requires all three explicit development flags documented in `docs/platform-account.md`. Public API exams retain reliable saving and authoritative server responsibilities; the current diagnostic flow follows `docs/diagnostic-ort.md`.

## Evidence and boundaries

Reference: [Uxcel direction](../review/uxcel-direction.md). The current visual system is recorded in [DESIGN.md](../../DESIGN.md) and its regenerated sidecar. Reference screenshots are evidence only; no new raster images ship. The approved account integration and demo isolation are recorded in [platform-account.md](../../docs/platform-account.md); this shared layout preserves active-exam timing and saving responsibilities. Current account captures are linked from the [account surface brief](src-pages-platform-home-ui-platform-home-page-tsx.md). Documentation records implementation and does not replace the final validation report.
