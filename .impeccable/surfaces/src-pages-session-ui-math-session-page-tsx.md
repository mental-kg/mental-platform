---
version: 1
slug: src-pages-session-ui-math-session-page-tsx
primary_target: src/pages/session/ui/math-session-page.tsx
related_targets:
  - src/pages/intro/ui/math-intro-page.tsx
  - src/pages/result/ui/math-result-page.tsx
  - src/app/styles/math-exam.css
  - src/app/styles/redesign.css
---

# ORT mathematics exam

Mode: Operate. The user approved a full Uxcel-inspired redesign on 10 November 2026, including the student platform, login and public exams. Latest user requirements override earlier visual directions: Sky blue #0593C6, white #FCFFFF, Hot Pink #D83995 for attention, local Google Sans 400–600 and the supplied Kimi icon alone, without a wordmark. Primary actions use dark #001018 text; links and selected text use #00668B. Local shared/ui components replace mental/ui.

## Direction contract

THESIS: A readable mathematical worksheet with persistent question navigation and truthful save status.

FIRST VIEWPORT: Intro pairs rules and a comparison example with a start panel. The active attempt keeps time and finish controls near the quiet question paper and navigator. Mobile uses the existing question sheet. The result presents score, counts and explanation hierarchy.

FORM: The shared Uxcel-inspired palette, Google Sans and Kimi identity apply here too. Flat controls, soft selection backgrounds and clear focus preserve the distinction between answer selection and confirmed feedback. KaTeX keeps dedicated math fonts.

INTERACTION: Thirty comparisons in thirty minutes, one correction, independent flags, reload recovery, reliable saving and review remain. Backend authentication, authoritative time and durable ACK are unchanged server responsibilities; development uses MSW.

## Evidence and boundaries

Reference: [Uxcel direction](../review/uxcel-direction.md). The current visual system is recorded in [DESIGN.md](../../DESIGN.md) and its regenerated sidecar. Reference screenshots are evidence only; no new raster images ship. API contracts, timers, storage and frontend/MSW boundaries remain unchanged. Documentation records implementation and does not replace the final validation report.
