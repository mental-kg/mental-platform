# Diagnostic ORT — Operate

THESIS: Two lengths, one dependable path from landing to a useful training result. The student can choose, answer, and resume without an account.

OWN-WORLD: Extend the existing Mental / Uxcel-inspired system: Google Sans, sky blue #0593C6, near-white #FCFFFF, Kimi brand mark, 8px controls and 12px panels. Reference: Mobbin Uxcel assessment flows ad2d1490-8529-4013-b250-2669e4d2e698 and 703273ad-ee00-49a6-a696-918868f1a4b4. No raster assets needed.

STORY: Choose short (20 questions, 15 minutes) or full (150 questions, 90 minutes); provide profile and consent; answer sections; receive the server's training estimate and section performance.

FIRST VIEWPORT: Clear title, two equal comparison cards, explicit duration and question count, one action per variant. Signature interaction: resume the server's active attempt with locally queued answers reconciled before sending.

FORM: Centered question, compact timer and progress, native answer radios, numbered navigation; stacked cards and controls on mobile. Use existing shared UI tokens.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Implementation and review — 2026-11-10

This is an ordinary extension of the incumbent system. `src/pages/diagnostic/ui/diagnostic.css` uses the existing semantic palette, flat bordered panels (12px), controls (8px), inherited local Google Sans and weights up to 600. The pages reuse `shared/ui` fields, checkbox, answer radios, buttons, progress, alerts and confirmation dialog. No new raster assets or global design tokens were introduced; `DESIGN.md` and `.impeccable/design.json` remain unchanged by this handoff.

The guest diagnostic container is capped at 1100px; eligible signed-in trial/rules/result pages now use the shared platform shell with full-width content and 30px padding. The active exam retains its focused workspace; questions use a focused 680px column or paired reading/question columns. At 900px the profile layout becomes more compact; at 640px comparison cards, profile, reading and result layouts stack. These are diagnostic-specific adaptations within the applicable guest or account shell; account navigation switches to a modal drawer below 1100px.

Routes: `/probniki` and `/ort` show the two variants; `/ort?variant=short|full` shows rules, profile and server consent; `/ort/exam/:attemptId` shows the active attempt; `/ort/result/:attemptId` shows the server result. The result remains explicitly a training estimate. Contract and reliability details are maintained in [diagnostic documentation](../../docs/diagnostic-ort.md) and [API contract](../../docs/api-contract.md).

Finish-review handoff: **ship UI**. The finish reviewer inspected all eight supplied desktop/mobile captures and reported no material findings. The diagnostic detector's font-size notices were advisory; the reviewed hierarchy preserves the existing visual direction. This documentation pass compared the source CSS/components, tokens, font declarations, design documents, routes and API adapter; it did not repeat screenshot capture or claim a live production completion.

Updated 2026-11-10: the backend accepts preflight from `https://app.mental.kg` with credentials and the required headers, as recorded in the diagnostic documentation and API contract. The former CORS launch blocker is resolved. This does not establish successful live completion of a diagnostic attempt or deployment of the frontend; neither was performed in this handoff. The landing work is limited to its trial URL, CTA and documentation; its visual design was not reviewed here.

Account/layout follow-up, 2026-11-10: `PRODUCT.md` now records the backend account and diagnostic boundary. `DESIGN.md` and the sidecar record the approved shared platform shell. Eligible signed-in users retain sidebar/navbar on `/probniki`, `/ort` and `/ort/result/*`; the guest and active-attempt layouts remain focused. The current account capture set is linked in the [account surface brief](src-pages-platform-home-ui-platform-home-page-tsx.md).
