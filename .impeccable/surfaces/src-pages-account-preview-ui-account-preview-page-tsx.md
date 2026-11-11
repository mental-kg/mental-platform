---
version: 1
slug: src-pages-account-preview-ui-account-preview-page-tsx
primary_target: src/pages/account-preview/ui/account-preview-page.tsx
related_targets:
  - src/pages/account-preview/ui/account-preview.css
  - src/pages/account-preview/ui/preview-progress.tsx
---

# Account preview

Mode: Operate. The development-only `/progress` preview follows the approved Mental platform shell and its Uxcel-inspired composition. `DESIGN.md` and `src/app/styles/tokens.css` govern the visual system.

## Surface contract

The page keeps overview and history tabs, skill bars, radar, activity, recent lessons and achievements. The name and grade in the identity card come from the authenticated `GET /me` session. The score and all other learning indicators come from the isolated development fixture and are labeled as demo data. The shell gives the content 30px desktop and 20px mobile gutters. Progress grids collapse at narrow widths without horizontal scrolling; keyboard tab navigation remains functional.

The standalone `/profile`, `/saved`, `/ranking` and `/settings` routes are removed. Saved, Ranking and Settings remain disabled sidebar placeholders. The avatar is static.

## Review evidence

Current desktop and mobile progress captures are written to `../review/account-preview/plan-{chromium,mobile}-progress.png` by the targeted E2E test. The implementation and [behavior contract](../../docs/account-preview.md) remain the source of truth.
