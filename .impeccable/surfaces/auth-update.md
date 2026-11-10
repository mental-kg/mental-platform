# Authentication update — Operate

THESIS: Choose a familiar identity, enter a password, and receive a clear next step based on confirmed server access.

OWN-WORLD: Extend the incumbent Mental / Uxcel-inspired system documented in `DESIGN.md`: local Google Sans, Kimi, sky blue, near-white surfaces, thin borders, 8px controls and 12px panels. This is a narrow surface extension; no new visual world, composition workshop, global tokens or raster assets are needed.

STORY: Choose phone or email → enter password → confirm the cookie session through `/me` → continue to the requested lesson route when allowed, or show the reason access is restricted with recheck and sign-out actions.

FIRST VIEWPORT: The existing desktop story and focused login form remain. A two-button identity selector precedes the identity and password fields; one primary action submits the form. Public trial links remain available without login.

FORM: Existing shared fields, buttons, alerts and state panels carry validation, loading, retry and access feedback. On mobile, the story is hidden and the form becomes the single focus. No registration, password-reset or parent-confirmation interface is introduced.

FINISH: The supplied finish review returned SHIP for the reviewed desktop/mobile states, with no material visual or UX findings. Implementation and evidence boundaries are recorded below.

## Implementation — 2026-11-10

The surface implementation is in `src/pages/login/ui/sign-in-form.tsx`, `login-page.tsx` and `login-page.css`; restricted access is rendered by `src/app/layout/session-layout.tsx` using the recovery slot in `src/shared/ui/states.tsx`. The selector uses a labelled button group and `aria-pressed`. Phone and email have separate labelled inputs and suitable input modes/autocomplete; only the selected identity is submitted. Errors use shared feedback and the password is cleared after the request.

The existing login container is capped at 1160px and the form at 380px. At 800px the layout becomes one column and hides the story; the narrow topbar adapts again at 400px. These are existing surface-specific rules, not new system breakpoints. Error and password-toggle motion follows existing motion tokens and respects reduced motion. `DESIGN.md`, `.impeccable/design.json` and the separately scoped home variant remain unchanged by this handoff.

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

Pre-existing context drift: `PRODUCT.md` still describes a non-authenticating demo login and the older frontend-only `/ort`. The current authorized integration is recorded in README and the API/diagnostic documentation. This handoff preserves PRODUCT and the global visual system and records only this reviewed extension.
