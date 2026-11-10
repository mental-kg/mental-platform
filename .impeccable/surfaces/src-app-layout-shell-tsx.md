---
version: 1
slug: src-app-layout-shell-tsx
primary_target: src/app/layout/shell.tsx
related_targets:
  - src/app/styles/global.css
  - src/app/styles/components.css
  - src/app/styles/redesign.css
  - src/app/styles/tokens.css
  - src/shared/ui/learning-controls.tsx
---

# Shared platform and public exam shell

Mode: Operate. The user approved a full Uxcel-inspired redesign on 10 November 2026, including the student platform, login and public exams. Latest user requirements override earlier visual directions: Sky blue #0593C6, white #FCFFFF, Hot Pink #D83995 for attention, local Google Sans 400–600 and the supplied Kimi icon alone, without a wordmark. Primary actions use dark #001018 text; links and selected text use #00668B. Local shared/ui components replace mental/ui.

## Direction contract

THESIS: A consistent, quiet interface across learning, login and exams keeps the next action visible.

FORM: Shared local buttons, fields, answer controls, chips and surfaces use the current tokens. Kimi is the sole brand mark; Google Sans is the sole UI family. Flat cards and fine boundaries replace raised edges and pill-shaped primary actions.

SURFACES: The student platform uses sidebar navigation and a search topbar. Public exams keep a separate 64px header, catalog, intro, attempt and report hierarchy. Login pairs a preparation explanation with the phone/password form on desktop, with a compact mobile adaptation.

INTERACTION: Native controls, visible focus, semantic current states, modal navigation and reduced motion remain. Learning uses development MSW; public API exams keep reliable saving and authoritative server responsibilities. Frontend-only `/ort` retains its separate local contract.

## Evidence and boundaries

Reference: [Uxcel direction](../review/uxcel-direction.md). The current visual system is recorded in [DESIGN.md](../../DESIGN.md) and its regenerated sidecar. Reference screenshots are evidence only; no new raster images ship. API contracts, timers, storage and frontend/MSW boundaries remain unchanged. Documentation records implementation and does not replace the final validation report.
