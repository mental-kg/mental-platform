import { http, HttpResponse } from 'msw';
import { env } from '@/shared/config';
// Wire-contract examples only, enabled together with explicit auth mocks.
export const platformHandlers = [
  http.get(`${env.authApiUrl}/mock-exam/attempts/active`, ({ cookies }) =>
    cookies.mental_auth_demo
      ? HttpResponse.json({ attempt: null })
      : HttpResponse.json({ error: { code: 'unauthorized' } }, { status: 401 }),
  ),
  http.get(`${env.authApiUrl}/bank/sections`, () => HttpResponse.json([])),
  http.get(`${env.authApiUrl}/bank/topics`, () => HttpResponse.json([])),
  http.get(`${env.authApiUrl}/mock-exam/attempts`, ({ cookies }) =>
    cookies.mental_auth_demo
      ? HttpResponse.json({
          items: [],
          next_cursor: null,
          server_now: new Date().toISOString(),
        })
      : HttpResponse.json({ error: { code: 'unauthorized' } }, { status: 401 }),
  ),
  http.get(`${env.authApiUrl}/mock-exam/entitlements`, ({ cookies }) =>
    cookies.mental_auth_demo
      ? HttpResponse.json({
          access_level: 'free',
          capabilities: {},
          expires_at: null,
          upgrade_url: null,
          server_now: new Date().toISOString(),
        })
      : HttpResponse.json({ error: { code: 'unauthorized' } }, { status: 401 }),
  ),
];
