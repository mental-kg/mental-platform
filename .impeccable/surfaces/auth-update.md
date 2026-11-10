# Authentication update — Operate

THESIS: Choose a familiar identity, enter a password, and receive a clear next step based on confirmed server access.

OWN-WORLD: Extend the incumbent Mental / Uxcel-inspired system documented in `DESIGN.md`: local Google Sans, Kimi, sky blue, near-white surfaces, thin borders, 8px controls and 12px panels. The authentication behavior extends the incumbent system. The later approved white-controls change updates global button foreground tokens and centers the login composition; it introduces no new visual world or raster assets.

STORY: Choose phone or email → enter password → confirm the cookie session through `/me` → continue to the requested lesson route when allowed, or show the reason access is restricted with recheck and sign-out actions.

FIRST VIEWPORT: A single focused login panel is centered on desktop and mobile. The desktop story and top «К пробным экзаменам» link are removed; Kimi, the heading and description are centered, while field labels remain left-aligned. A two-button identity selector precedes the identity and password fields; one primary action submits the form. The lower «Попробовать экзамен без входа» link remains available without login.

FORM: Existing shared fields, buttons, alerts and state panels carry validation, loading, retry and access feedback. The same single-column composition keeps the form in focus at every viewport width. No registration, password-reset or parent-confirmation interface is introduced.

FINISH: The supplied finish review returned SHIP for the reviewed desktop/mobile states, with no material visual or UX findings. Implementation and evidence boundaries are recorded below.

## Implementation — 2026-11-10

The surface implementation is in `src/pages/login/ui/sign-in-form.tsx`, `login-page.tsx` and `login-page.css`; restricted access is rendered by `src/app/layout/session-layout.tsx` using the recovery slot in `src/shared/ui/states.tsx`. The selector uses a labelled button group and `aria-pressed`. Phone and email have separate labelled inputs and suitable input modes/autocomplete; only the selected identity is submitted. Errors use shared feedback and the password is cleared after the request.

The login panel is capped at 380px. Its grid container centers the panel in at least 100dvh with 48px vertical and 24px horizontal padding; the panel stays in document flow when content needs more height. No story/topbar breakpoint remains. Error and password-toggle motion follows existing motion tokens and respects reduced motion. The approved global foreground and text-selection rules are recorded in `DESIGN.md` and `.impeccable/design.json`; unrelated home layout and radius choices remain scoped.

The server contract validates `account_status`, `study_access` and `role`. A successful login response alone does not establish a session: `/me` must confirm the cookie-backed profile. Protected learning screens require active status and `study_access: true`; otherwise the screen explains the restriction and offers «Проверить доступ» and sign out. The server remains responsible for access enforcement. Phone/email credentials, cookie behavior, permitted return routes and cache handling are documented in the [API contract](../../docs/api-contract.md#авторизация-подключённый-backend).

When available, a stored guest UUID is sent as `X-Guest-Id` for server-side trial transfer. The interface does not promise successful transfer merely because login succeeded, and unavailable browser storage does not prevent cookie login. The submit button shows a countdown for `Retry-After`: 429 uses the header or a 900-second fallback; 503 pauses when the header is present. The countdown uses `performance.now`.

## Review evidence and limits

The finish-review handoff reports **SHIP**, five review sections and no material visual/UX findings. It covered these six supplied captures in `.impeccable/review/auth-update/`:

- `desktop-phone.png` and `mobile-phone.png`;
- `desktop-email.png` and `mobile-email.png`;
- `desktop-restricted.png` and `mobile-restricted.png`.

The implementation handoff also reports an empty detector result (`[]`) and a clean states hook. This documentation pass checked the source files, incumbent design documents, API contract, README, diagnostic documentation and capture inventory. It did not rerun the browser, screenshots, detectors or automated tests; the supplied review result is not a claim of live authentication or guest transfer.

Successful login with a real student account and transfer of real guest attempts remain unverified because no test account was available. Auth MSW is a development/test simulation; learning data remains a separate development mock integration. Registration, parent confirmation and password reset are outside this surface's implemented scope.

The recorded 2026-11-10 preflight check accepts `https://app.mental.kg` with credentials and required headers, resolving the earlier CORS blocker; see the [diagnostic documentation](../../docs/diagnostic-ort.md) and [README](../../README.md). A successful preflight does not establish a successful live student flow.

Pre-existing context drift: `PRODUCT.md` still describes a non-authenticating demo login and the older frontend-only `/ort`. The current authorized integration is recorded in README and the API/diagnostic documentation. This handoff preserves PRODUCT; the current global foreground change is recorded separately from authentication behavior.

## White controls and centered login — 2026-11-10

The user approved white text and icons on Sky blue and Hot Pink buttons, one brand accent per control, and white browser text selection on blue across all pages. The login story and upper trial link were removed, and the form was centered as described above. Authentication, validation, loading and the lower guest-trial action retain their existing behavior.

The supplied finish review returned **SHIP**, five review sections and no material findings for the six captures in `.impeccable/review/white-controls/`: `desktop-login.png`, `mobile-login.png`, `desktop-home.png`, `mobile-home.png`, `desktop-trials.png` and `mobile-trials.png`. The supplied `computed-styles.json` and `loaded-controls.json` confirm white foregrounds on sampled colored controls and their descendants, white text selection on blue, and no viewport overflow in the reviewed desktop/mobile pages. This is sampled UI evidence, not a claim that every route or state was exercised.

This documentation pass checked the relevant tokens, global selection rule, login source and evidence inventory. It did not rerun browser captures, detectors or automated tests. The detector's existing font-size, radius and color advisories did not require additional changes in this approved scope. Live authentication and guest-transfer limits above still apply.
