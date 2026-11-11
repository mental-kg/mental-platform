---
version: 1
slug: src-pages-platform-home-ui-course-detail-tsx
primary_target: src/pages/platform-home/ui/course-detail.tsx
related_targets:
  - src/pages/platform-home/ui/course-detail.css
  - src/pages/platform-home/ui/course-start-dialog.tsx
  - src/pages/platform-home/ui/course-start-dialog.css
  - src/pages/platform-home/model/course-details.ts
---

# Course details

Mode: Operate. Explicit user reference `/Users/islamaibekov/Downloads/Uxcel Web 53.png`, researched through Mobbin MCP: https://mobbin.com/screens/a76d44d0-b217-433a-82c5-b2da8cf702f6 and follow-on skills/programme views 60529f8a-86fe-409a-bd5b-bd992f3751f7 and 8b96d9a4-1e83-4a5b-8bb4-4f41591bbc07. Code-led extension of the existing Mental shell.

## Direction contract

THESIS: A course-detail composition explains an ORT direction and its published topics, with a clear next preparation action.

OWN-WORLD: Local Google Sans, Mental blue/white actions, neutral ground, 24px outer/12px inner corners. Reuse the five editable course SVGs; no new raster or provider claims.

STORY: Read the overview, expand detail, inspect practice skills and actual bank topics, then open a trial or use browser Back to return to the catalogue with category/sort preserved. The shared Courses sidebar destination remains available. Lessons and account learning progress await a backend contract; no fabricated 18-topic syllabus, passing threshold, ratings, author, duration, certificates or completion percentage.

FIRST VIEWPORT: Two columns: prominent title, description, factual metadata, an available-lesson start action and share action on the left; illustrated learning card on the right. No breadcrumbs. The latest user request restores the hero «Начать обучение» action; it opens the same dialog as the right learning card and lesson card. Below: about, details, skills and topic list; a secondary right card links to actual preparation/history. The right rail stays aligned while the long description scrolls, and stacks naturally on mobile.

FORM: Direct screenshot structure, no concept tournament or comp. Wide desktop uses a 340px sticky rail and 40px gap. At widths up to 1300px, the rail is 300px with 28px gap. Sticky top is `calc(var(--app-header-height) + 24px)`. At 900px or below, the main layout stacks with a 32px gap and the rail becomes two static columns; at 600px or below, its cards stack in one column. The main title is clamp(30px, 2.8vw, 40px), 32px on compact desktop and 30px on mobile. Lead/about/section text uses 18/17/23px, reducing to 16/16/22px on mobile. The about text is limited to 68ch. Outer cards use 24px corners, artwork/controls 12px; action and copy targets are at least 44px. Existing catalogue SVGs and their 4:3 stages are reused without new assets.

INTERACTION: Read-more toggles real editorial text with aria-expanded/controls. Facts are a definition list; skill checks are editorial bullets, not completed tasks. Topic titles and counts come from `GET /bank/topics`; header totals appear only after successful nonempty data. Loading, retryable error, empty topics and published topics remain distinct. Extra server directions without an editorial entry use their description and omit invented skills. Copy link awaits `navigator.clipboard.writeText` for an origin-based canonical `/assignments?section=…` URL: pending disables the action, resolved success shows copied feedback, rejection shows manual-copy guidance. No local breadcrumbs or back link remain; browser Back preserves catalogue category/sort, and shared sidebar navigation stays available. The rail states account learning progress is unavailable. It links to trial, history and settings routes; for `math_choice` with DEV-only `env.coursePreview`, the hero and rail «Начать обучение» actions and the lesson card open the user-authorized start dialog. «Начать урок» navigates to `/courses/lesson-preview?entry=lesson`; «Читать теорию» uses `entry=theory`. A fresh mock lesson starts at question or theory respectively; an existing confirmed attempt is preserved, and theory can be consulted without resetting answers. That local mock lesson is separate from real account progress and hidden in production. The latest user request removes demo/account-result explanatory prose from the interface; these developer boundaries remain in effect.

START DIALOG: The user-provided `Uxcel Web 64 (1).png` is the local composition reference. `CourseStartDialog` uses Radix Dialog with a trapped focus, labelled close target, Escape dismissal and focus restoration to the opener. A white, centered surface is `min(440px, calc(100vw - 32px))` wide, with a 24px radius and a 38% dark overlay. A 136px circle overlaps the top edge by 68px and reuses `lesson-quarters.svg`; the title is «Доли и проценты», followed by «3 объяснения» and «5 заданий». Full-width actions are at least 48px tall with 12px corners. At viewport heights of 560px or less, the illustration becomes a 96px circle in normal flow and the modal scrolls within `calc(100dvh - 24px)`. The 180ms opacity entrance is disabled with reduced motion. Existing semantic colors, Google Sans and shared button classes remain authoritative; these dimensions stay local, with no new global tokens or artwork. Only the allowed `math_choice` preview exposes this dialog; other directions keep trial/preparing behavior.

FINISH: The earlier independent finish reviewer returned disposition ship with no material findings for this code-led detail extension, including the final no-breadcrumb correction. The verdict covers the eight current captures below, responsive layout without overflow, API truth, readable states and interactions. It does not certify an entirely green full E2E run; automated validation is recorded separately. No new raster or SVG is shipped. That earlier verdict does not certify the later start-dialog extension; its review and automated results are recorded separately.

## Evidence and boundaries

Reviewed current captures: [desktop](../review/uxcel-course-detail/desktop.png), [mobile](../review/uxcel-course-detail/mobile.png), [narrow](../review/uxcel-course-detail/narrow.png), [tablet](../review/uxcel-course-detail/tablet.png), [compact](../review/uxcel-course-detail/compact.png), [published topics](../review/uxcel-course-detail/published.png), [expanded overview](../review/uxcel-course-detail/expanded.png), [API error](../review/uxcel-course-detail/error.png). These captures use intercepted HTTP responses and do not establish live lessons or learning progress. Earlier catalogue-detail screenshots are superseded for this surface.

[DESIGN.md](../../DESIGN.md) and the sidecar `courseDetail` extension retain the incumbent token system; [courses.md](../../docs/courses.md) and this brief describe the later start-dialog extension. The existing catalogue categories/sort and home constraints remain unchanged. The original 14 SVGs plus five course SVGs form the 19-file catalogue/home collection; this detail extension only reuses them. The separate lesson preview adds its own five SVGs.

The separately reviewed lesson-preview extension and its state/asset boundaries are documented in [the learning brief](src-pages-course-learning-ui-course-learning-page-tsx.md); the earlier detail verdict does not certify all lesson screens.

The start-dialog finish review returned **ship**, scoped to the desktop/mobile modal captures (`course-start-account-chromium.png`, `course-start-account-mobile.png`). No material modal fixes were requested. The review does not claim full AA contrast: white on the user-mandated Sky blue remains a constrained brand adaptation.
