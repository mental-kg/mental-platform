---
version: 1
slug: src-pages-account-preview-ui-account-preview-page-tsx
primary_target: src/pages/account-preview/ui/account-preview-page.tsx
related_targets:
  - src/pages/account-preview/ui/account-preview.css
  - src/pages/account-preview/ui/preview-progress.tsx
  - src/pages/account-preview/ui/preview-profile.tsx
  - src/pages/account-preview/ui/preview-settings.tsx
  - src/pages/account-preview/ui/preview-saved.tsx
  - src/pages/account-preview/ui/preview-ranking.tsx
---

# Account preview

Mode: Operate. Extend the approved Mental account shell and existing Uxcel-inspired design, not a new visual world. `DESIGN.md`, `.impeccable/design.json` and `src/app/styles/tokens.css` remain the shared authority. This surface does not introduce global tokens.

## Reference evidence and boundary

Mobbin was configured but unavailable in this task's tools. The user explicitly allowed public-web Uxcel references instead. [Official Uxcel My Progress on Dribbble](https://dribbble.com/shots/20935071-Uxcel-App-My-Progress) supports the profile/score, skill bars, radar and achievement composition; [official Uxcel Designer Rankings on Dribbble](https://dribbble.com/shots/21128811-Uxcel-Designer-Rankings) supports rows, search, filters and details. The inspected captures are [progress](../references/account-preview/uxcel-progress.png) and [ranking](../references/account-preview/uxcel-ranking.png). The [Uxcel-owned profile illustration](https://ahoi.dev/uxcel-ux-designer-profiles/) and [official Uxcel account/preferences help](https://help.uxcel.com/en/help/articles/4804969-managing-your-uxcel-account-and-preferences) support only profile cover/avatar/skills and separation of profile/preferences. They are not full-screen fidelity evidence for profile or settings. Saved has no direct full-screen Uxcel reference; it reuses the already approved Uxcel-derived Mental course cards. No Uxcel image ships in the app.

## Surface contract

THESIS: Make an individual preparation story legible across progress, profile, settings, saved materials and a practice ranking without suggesting official ORT scores or a live social service.

FORM: All five routes retain the shared platform sidebar and navbar. The local system keeps Google Sans, `#FCFFFF` light canvas, Sky blue `#0593C6`, thin borders, 24px main cards and 12px controls/inner panels. Progress starts with overview/history tabs, a profile and skill card beside the radar, then summary, activity, recent lessons and achievements. Profile uses a cover/avatar identity card with skills and awards beside a facts rail. Settings separates profile, notifications and learning preferences; Saved uses the incumbent course-art cards with type/search/sort controls; Ranking uses period controls, grade/search filters and expandable participant details. Hot Pink is a small emphasis only. Existing shell and component vocabulary govern hierarchy, focus and empty/error states.

RESPONSIVE: The shell switches to its mobile drawer. Progress grids collapse by 1050px and stack further by 600px (with a narrow-phone adjustment at 390px); profile's side rail collapses by 960px and its identity layout by 680px; settings becomes one column by 850px and compresses again by 600px; Saved reduces columns by 1200px and stacks by 640px; Ranking hides secondary columns by 1000px and becomes compact by 650px. Keep controls usable and text readable without horizontal page scrolling. Reduced-motion preferences suppress decorative motion.

INTERACTION: `GET/PATCH /__account-preview` and `entities/account-preview` supply one revisioned snapshot. Settings save only on explicit submit; an error keeps typed values. Saved removal confirms after persistence and offers restore. Search/filter/sort and ranking period/expansion are local UI state. Private profile hides the current mock ranking entry. Notification toggles do not subscribe to anything, and sound/language preferences do not change real lessons or locale. Links from Saved open existing course section routes, not a promised published lesson. All counts, skills, awards, participants and practice scores are demo data from `app/mocks`; the real auth gate remains. The DEV-only flag defaults on, while production keeps real progress/settings, routes profile to the real editor and leaves Saved/Ranking unavailable.

## Review evidence

Desktop and mobile captures for all five screens are in `../review/account-preview/plan-{chromium,mobile}-{progress,profile,settings,saved,ranking}.png`; all ten were refreshed after the targeted fixes. The first visual review identified three findings: mobile ranking header wrap, distinction of ranking points metrics, and disabled Save contrast. The follow-up reviewer confirmed those three resolved and returned SHIP for that scoped delta. This is not a separate full-screen fidelity review of profile, settings or Saved. The implementation source and [behavior contract](../../docs/account-preview.md) remain the behavior authority; no QA result is inferred from the captures.
