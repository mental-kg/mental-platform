import { http, HttpResponse } from 'msw';
import { env } from '@/shared/config';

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
const invalid = (code: string, status: number) =>
  HttpResponse.json({ error: { code } }, { status });

// Development/demo wire-contract simulation; no real account or legal consent is created.
export const registrationHandlers = [
  http.get(`${env.authApiUrl}/legal/consent`, () => HttpResponse.json(consent)),
  http.post(`${env.authApiUrl}/auth/register/start`, async ({ request }) => {
    const body: unknown = await request.json();
    if (typeof body !== 'object' || body === null || !('birth_date' in body))
      return invalid('validation_error', 422);
    return HttpResponse.json(
      {
        registration_token:
          body.birth_date === '2015-01-01' ? childToken : regularToken,
        code_expires_in: 300,
        verification_required: 'email' in body,
      },
      { status: 202 },
    );
  }),
  http.post(`${env.authApiUrl}/auth/register/verify`, async ({ request }) => {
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
  http.post(`${env.authApiUrl}/auth/register/complete`, async ({ request }) => {
    const body: unknown = await request.json();
    if (
      typeof body !== 'object' ||
      body === null ||
      !('consent_version' in body) ||
      body.consent_version !== consent.version
    )
      return invalid('consent_version_unknown', 422);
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
  http.post(`${env.authApiUrl}/auth/parent-consent/start`, () =>
    HttpResponse.json(
      {
        consent_token: 'demo-parent-token-1234567890123456',
        code_expires_in: 300,
      },
      { status: 202 },
    ),
  ),
  http.post(
    `${env.authApiUrl}/auth/parent-consent/confirm`,
    async ({ request }) => {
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
    },
  ),
  http.post(`${env.authApiUrl}/auth/resend`, () =>
    HttpResponse.json({ status: 'sent' }, { status: 202 }),
  ),
];
