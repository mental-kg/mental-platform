# mental

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, Vite, TanStack Router/Query, Zustand, Tailwind v4, shadcn/ui and Radix. Explicitly requested by the user.

## Users

Students preparing for ОРТ in Kyrgyzstan, including users of inexpensive Android phones.

## Product Purpose

Public trial exams for prospective mental customers at `/probniki` and a functional frontend student platform demo. Trial visitors can use public exams without a subscription. Students can complete homework, read lessons, answer practice questions, review explanations, follow progress and edit a local demo profile.

## Capabilities and Constraints

The public trial catalog has its own layout and requires no subscription. `/` and `/dashboard` show the next unfinished lesson, a selectable practice list, subject directions, weekly activity, lesson completion and the student's target score. The topbar searches lesson, homework and practice titles and opens real activity routes. The seven sidebar destinations are home, topics/tests, homework, practice, public trials, progress and settings; mobile uses a modal drawer.

The home recommends the first unfinished lesson or a repeat when all lessons are complete. Practice selection opens `/practice?item=…`; its completed count follows confirmed history and does not reset daily. The weekly rhythm uses activity dates and assigned minutes. The goal panel shows lesson completion separately from the target score; no XP, exam date or score forecast is invented. `/homework` provides subject/status filters and graded questions; `/assignments` provides lessons and consolidation quizzes; `/practice` provides short subject tests and links to public trials. `/progress` shows completion, accuracy, seven-day study activity and filtered history. `/settings` edits the name, grade, score goal and daily study minutes; the phone is read-only.

These flows use validated learning API calls with development-only MSW and persist to localStorage for the mock cookie session. Successful completion updates recommendations, history and statistics. Repeating an activity updates grading without duplicating completion or study time. Study minutes are the activity's assigned duration, not measured elapsed time. Unsubmitted answers are page-local and are lost on reload. The seeded last-test score is separate from learning accuracy and public exam results; no official ОРТ conversion is implemented. Storage failure must surface as an error rather than a success.

The old `/learning` and `/mock-exams` routes remain removed. The phone/password form at `/login` accepts development demo credentials and navigates to `/` without authenticating; the platform is directly accessible. The mock cookie only scopes local data. Production excludes MSW, learning fixtures and answer keys and requires a real API. There is no real authorization, cross-device sync, subscription, payment or teacher assignment service. Existing public exam and result URLs remain stable. An optional VITE_PLATFORM_URL links to the separately hosted subscriber platform. The six-question API demo, 30-question / 30-minute mathematics exam and frontend-only `/ort` remain separate. Never present demo results as official scores.

## Brand Commitments

The 2026-11-10 user direction establishes one Uxcel-inspired system across the student platform, login and public exams, including `/ort` and `/probniki`. Mobbin references inform the compact navigation, flat bordered cards and clear resource hierarchy. The user's palette is Sky blue `#0593C6`, white `#FCFFFF` and Hot Pink `#D83995` for attention. Use the supplied Kimi icon alone in brand positions and favicon, without the mental wordmark. All interface text, headings and controls use locally served Google Sans, weights 400–600, with its OFL notice. Mathematical notation retains dedicated math fonts.

Local `shared/ui` controls replace the removed `@mental-academy/ui` dependency. Visual truth lives in `src/app/styles/tokens.css`, documented in `DESIGN.md`; surface behavior is recorded in `docs/platform-dashboard.md` and `docs/brilliant-design-system.md`. Russian UX copy follows `docs/ux-ui-guidelines.md`. Existing frontend/MSW capabilities remain the product boundary; visual references do not authorize new backend functionality.

## Accessibility & Inclusion

Keyboard navigation, readable contrast, visible focus, semantic controls, responsive mobile layout.
