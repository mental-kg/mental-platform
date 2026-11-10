import { delay, http, HttpResponse } from 'msw';
import { credentialsSchema, profilePatchSchema } from '@/entities/session';
import { env } from '@/shared/config';

const mockProfile = {
  name: 'Тестовый ученик',
  phone: '+996******165',
  email: null,
  grade: 11,
  goal: 'Подготовиться к ОРТ',
  subjects: ['math'],
  role: 'student',
  account_status: 'active',
  study_access: true,
};
let profileChanges: Record<string, unknown> = {};
// Development-only session simulation. Never included in production.
export const authHandlers = [
  http.get(`${env.authApiUrl}/me`, ({ cookies }) => {
    if (cookies.mental_auth_demo === 'student')
      return HttpResponse.json({ ...mockProfile, ...profileChanges });
    if (cookies.mental_auth_demo === 'email')
      return HttpResponse.json({
        ...mockProfile,
        ...profileChanges,
        phone: null,
        email: 's***@example.com',
      });
    if (cookies.mental_auth_demo === 'pending')
      return HttpResponse.json({
        ...mockProfile,
        account_status: 'pending_parent_consent',
        study_access: false,
      });
    return HttpResponse.json(
      { error: { code: 'unauthorized' } },
      { status: 401 },
    );
  }),
  http.patch(`${env.authApiUrl}/me`, async ({ request, cookies }) => {
    if (!['student', 'email'].includes(cookies.mental_auth_demo ?? ''))
      return HttpResponse.json(
        { error: { code: 'unauthorized' } },
        { status: 401 },
      );
    const parsed = profilePatchSchema.safeParse(await request.json());
    if (!parsed.success)
      return HttpResponse.json(
        { error: { code: 'validation_error' } },
        { status: 422 },
      );
    profileChanges = { ...profileChanges, ...parsed.data };
    return HttpResponse.json({
      ...mockProfile,
      ...profileChanges,
      ...(cookies.mental_auth_demo === 'email'
        ? { phone: null, email: 's***@example.com' }
        : {}),
    });
  }),
  http.post(`${env.authApiUrl}/auth/login`, async ({ request }) => {
    await delay(100);
    const parsed = credentialsSchema.safeParse(await request.json());
    if (!parsed.success)
      return HttpResponse.json(
        { error: { code: 'validation_error' } },
        { status: 422 },
      );
    const recipient =
      'email' in parsed.data ? parsed.data.email : parsed.data.phone;
    if (recipient === 'limited@example.com')
      return HttpResponse.json(
        { error: { code: 'rate_limited' } },
        { status: 429, headers: { 'Retry-After': '2' } },
      );
    const pending = recipient === 'parent-needed@example.com';
    if (
      (!['+996706916165', 'student@example.com'].includes(recipient) &&
        !pending) ||
      parsed.data.password !== '200x30003x'
    )
      return HttpResponse.json(
        { error: { code: 'invalid_credentials' } },
        { status: 401 },
      );
    const cookie = pending
      ? 'pending'
      : 'email' in parsed.data
        ? 'email'
        : 'student';
    return HttpResponse.json(
      {
        account_status: pending ? 'pending_parent_consent' : 'active',
        study_access: !pending,
        role: 'student',
      },
      {
        headers: {
          'Set-Cookie': `mental_auth_demo=${cookie}; Path=/; SameSite=Lax`,
        },
      },
    );
  }),
  http.post(
    `${env.authApiUrl}/auth/logout`,
    () =>
      new HttpResponse(null, {
        status: 204,
        headers: {
          'Set-Cookie': 'mental_auth_demo=; Path=/; Max-Age=0; SameSite=Lax',
        },
      }),
  ),
];
