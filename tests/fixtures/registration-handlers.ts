import { http, HttpResponse } from 'msw';

const consent = {
  version: 'demo-consent-1',
  text: '# Согласие на обработку персональных данных\n\nДемонстрационный текст согласия.',
  stored_outside_kg: true,
  effective_from: '2026-11-01',
  text_sha256:
    '20d24e2083075b6431b9527d07c90b343ee581a67d92de4152a0b9b249521383',
};
const regularToken = 'demo-registration-token-1234567890';
const childToken = 'demo-child-registration-token-1234567890';
// Contacts ending in these values already belong to an account.
const takenToken = 'demo-taken-registration-token-12345';
const takenContacts = ['+996700000000', 'taken@example.com'];
const invalid = (code: string, status: number) =>
  HttpResponse.json({ error: { code } }, { status });

// Test-only registration responses.
export const registrationHandlers = [
  http.get(`*/auth-api/legal/consent`, () => HttpResponse.json(consent)),
  // A visitor without a guest session has no saved questionnaire.
  http.get(`*/auth-api/consultation`, () => invalid('unauthorized', 401)),
  http.post(`*/auth-api/auth/register/start`, async ({ request }) => {
    const body: unknown = await request.json();
    if (typeof body !== 'object' || body === null || !('birth_date' in body))
      return invalid('validation_error', 422);
    return HttpResponse.json(
      {
        registration_token: takenContacts.some((contact) =>
          Object.values(body).includes(contact),
        )
          ? takenToken
          : body.birth_date === '2015-01-01'
            ? childToken
            : regularToken,
        code_expires_in: 300,
        verification_required: 'email' in body,
      },
      { status: 202 },
    );
  }),
  http.post(`*/auth-api/auth/register/verify`, async ({ request }) => {
    const body: unknown = await request.json();
    if (
      typeof body !== 'object' ||
      body === null ||
      !('code' in body) ||
      body.code !== '123456'
    )
      return invalid('code_invalid', 400);
    return HttpResponse.json({
      status: 'verified',
      needs_parent_consent: 'token' in body && body.token === childToken,
    });
  }),
  http.post(`*/auth-api/auth/register/complete`, async ({ request }) => {
    const body: unknown = await request.json();
    if (
      typeof body !== 'object' ||
      body === null ||
      !('consent_version' in body) ||
      body.consent_version !== consent.version
    )
      return invalid('consent_version_unknown', 422);
    // The server names an occupied contact only here, never at the start.
    if ('token' in body && body.token === takenToken)
      return invalid('registration_failed', 409);
    const pendingParent = 'token' in body && body.token === childToken;
    return HttpResponse.json(
      {
        account_status: pendingParent ? 'pending_parent_consent' : 'active',
        study_access: !pendingParent,
      },
      {
        status: 201,
        headers: {
          'Set-Cookie': `mental_auth_demo=${pendingParent ? 'pending' : 'student'}; Path=/; SameSite=Lax`,
        },
      },
    );
  }),
  http.post(`*/auth-api/auth/parent-consent/start`, () =>
    HttpResponse.json(
      {
        consent_token: 'demo-parent-token-1234567890123456',
        code_expires_in: 300,
      },
      { status: 202 },
    ),
  ),
  http.post(`*/auth-api/auth/parent-consent/confirm`, async ({ request }) => {
    const body: unknown = await request.json();
    if (
      typeof body !== 'object' ||
      body === null ||
      !('code' in body) ||
      body.code !== '123456'
    )
      return invalid('code_invalid', 400);
    return HttpResponse.json(
      { status: 'active', study_access: true },
      {
        headers: {
          'Set-Cookie': 'mental_auth_demo=student; Path=/; SameSite=Lax',
        },
      },
    );
  }),
  http.post(`*/auth-api/auth/resend`, () =>
    HttpResponse.json({ status: 'sent' }, { status: 202 }),
  ),
];
