import { z } from 'zod';
import { request } from '@/shared/api';
import { env } from '@/shared/config';

type Contact = { phone: string } | { email: string };
const transport = {
  method: 'POST',
  baseUrl: env.authApiUrl,
  requestedWith: false,
} as const;

export function startPasswordReset(contact: Contact, signal: AbortSignal) {
  return request(
    '/auth/password/reset/start',
    z.object({
      reset_token: z.string().min(1),
      code_expires_in: z.number().int().positive(),
    }),
    { ...transport, body: contact, signal },
  );
}
export function verifyPasswordReset(
  token: string,
  code: string,
  signal: AbortSignal,
) {
  return request(
    '/auth/password/reset/verify',
    z.object({ status: z.literal('verified') }),
    {
      ...transport,
      body: { token, code },
      signal,
    },
  );
}
export function completePasswordReset(
  token: string,
  password: string,
  signal: AbortSignal,
) {
  return request(
    '/auth/password/reset/complete',
    z.object({ status: z.literal('password_changed') }),
    {
      ...transport,
      body: { token, password },
      signal,
    },
  );
}
export function resendPasswordReset(token: string, signal: AbortSignal) {
  return request('/auth/resend', z.object({ status: z.literal('sent') }), {
    ...transport,
    body: { token },
    signal,
  });
}
