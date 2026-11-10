# mental

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, Vite, TanStack Router/Query, Zustand, Tailwind v4, shadcn/ui and Radix. Explicitly requested by the user.

## Users

Students preparing for ОРТ in Kyrgyzstan, including users of inexpensive Android phones.

## Product Purpose

Public trial exams for prospective mental customers and a server-backed student account for ОРТ preparation. Visitors can start public trials without a subscription. Signed-in students see their own profile, trial history and access, browse published bank sections and topics, and update their preparation profile.

## Capabilities and Constraints

The default platform validates the cookie session with `GET /me`. `/` and `/dashboard` show the account name and goal, recent trial attempts, grade, subjects and access returned by the server. `/progress` provides paginated trial history and links to continue an active attempt or open its result; scores are training estimates, not official ОРТ results. Account history uses `GET /mock-exam/attempts` without a guest identity fallback. Access comes from `GET /mock-exam/entitlements`; the UI does not infer payment from a subscription link.

`/settings` edits changed name, grade (1–11), goal and subjects through `PATCH /me`. Masked contacts returned by the server are read-only. A successful response updates the shared profile; a failed save retains the entered values. Sign-in and sign-out clear account query data. Loading, expired session, unavailable access, empty data and request errors remain distinct states.

`/assignments` lists `GET /bank/sections` and loads `GET /bank/topics?section=…` for the selected section. Topbar search finds those published sections and opens their topics. Bank metadata is not an available lesson or question player. The backend does not yet expose lessons, homework, topic practice or study minutes: `/homework` and `/practice` show honest unavailable states and a working trial link. No seeded name, streak, completed lessons, target score or activity minutes substitute for missing account data.

One app-owned sidebar and navbar surround `/`, `/dashboard`, `/assignments`, `/homework`, `/practice`, `/progress` and `/settings`. Eligible signed-in accounts also keep this shell on `/probniki`, `/ort` and `/ort/result/*`. Guests retain the public exam layout; login and active exam workspaces retain their focused layouts. Seven working sidebar destinations coexist with the approved disabled Saved and Ranking placeholders. On mobile the same navigation opens as a modal drawer. Layout details and source ownership are recorded in [platform-account.md](docs/platform-account.md).

The older local learning demonstration is available only in development when all three flags are explicitly enabled: `VITE_ENABLE_LEARNING_DEMO=true`, `VITE_ENABLE_AUTH_MOCKS=true` and `VITE_ENABLE_MOCKS=true`. Its lessons, homework, practice, streaks and local profile are isolated test/demo capabilities. A general mocks flag alone must not inject those data into a real account. Production excludes MSW, learning fixtures and answer keys. Frontend tests can intercept API responses; those tests do not prove successful live authentication or live result completion.

The old `/learning` and `/mock-exams` routes remain removed. Public trial links remain available to guests; an optional `VITE_PLATFORM_URL` links to a separately hosted subscriber platform. The server-backed diagnostic contract and its result limitations are documented in [diagnostic-ort.md](docs/diagnostic-ort.md). Existing API-exam saving, timing and server responsibilities remain in force. No teacher assignment service or payment flow is implied by the account interface.

## Brand Commitments

The 2026-11-10 user direction establishes one Uxcel-inspired system across the student platform, login and public exams, including `/ort` and `/probniki`. Mobbin references inform the compact navigation, flat bordered cards and clear resource hierarchy. The user's palette is Sky blue `#0593C6`, white `#FCFFFF` and Hot Pink `#D83995` for attention. Use the supplied Kimi icon alone in brand positions and favicon, without the mental wordmark. All interface text, headings and controls use locally served Google Sans, weights 400–600, with its OFL notice. Mathematical notation retains dedicated math fonts.

Local `shared/ui` controls replace the removed `@mental-academy/ui` dependency. Visual truth lives in `src/app/styles/tokens.css`, documented in `DESIGN.md`; current account behavior is recorded in `docs/platform-account.md`, with the legacy learning demonstration in `docs/platform-dashboard.md` and visual foundations in `docs/brilliant-design-system.md`. Russian UX copy follows `docs/ux-ui-guidelines.md`. Only the documented backend account and diagnostic endpoints are connected; visual references do not authorize invented learning or payment functionality.

## Accessibility & Inclusion

Keyboard navigation, readable contrast, visible focus, semantic controls, responsive mobile layout.
