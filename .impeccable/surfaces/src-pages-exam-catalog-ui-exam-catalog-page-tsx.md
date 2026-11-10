---
version: 1
slug: src-pages-exam-catalog-ui-exam-catalog-page-tsx
primary_target: src/pages/exam-catalog/ui/exam-catalog-page.tsx
related_targets:
  - src/app/layout/public-exam-layout.tsx
  - src/app/styles/exam-catalog.css
  - src/app/styles/redesign.css
  - src/app/routes/_public.probniki.tsx
---

# Public trial catalog

Mode: Operate. The user approved a full Uxcel-inspired redesign on 10 November 2026, including the student platform, login and public exams. Latest user requirements override earlier visual directions: Sky blue #0593C6, white #FCFFFF, Hot Pink #D83995 for attention, local Google Sans 400–600 and the supplied Kimi icon alone, without a wordmark. Primary actions use dark #001018 text; links and selected text use #00668B. Local shared/ui components replace mental/ui.

## Direction contract

THESIS: Make free trial access explicit and help prospective students choose an available exam.

FIRST VIEWPORT: Public header with Kimi, concise title and access explanation, then bordered cards with a cover above title and metadata. The subscription callout follows the catalog. The grid uses three desktop columns, two at 960px and one at 600px.

FORM: Current shared palette, typography and flat card geometry; existing catalog photographs are reused. The catalog remains at `/probniki`; `/` opens the student platform.

INTERACTION: Exam links preserve existing URLs. `VITE_PLATFORM_URL` optionally adds the separately hosted platform link. Subscription links preserve the official pricing destination; no payment or authorization capability is added.

## Evidence and boundaries

Reference: [Uxcel direction](../review/uxcel-direction.md). The current visual system is recorded in [DESIGN.md](../../DESIGN.md) and its regenerated sidecar. Reference screenshots are evidence only; no new raster images ship. API contracts, timers, storage and frontend/MSW boundaries remain unchanged. Documentation records implementation and does not replace the final validation report.
