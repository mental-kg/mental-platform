import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { env } from '@/shared/config';
import { request } from '@/shared/api';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
const timestamp = z.iso.datetime({ offset: true });

export const accountSessionsOptions = () =>
  queryOptions({
    queryKey: ['account-sessions'],
    queryFn: ({ signal }) =>
      request(
        '/me/sessions',
        z.object({
          sessions: z.array(
            z.object({
              id: z.uuid(),
              created_at: timestamp,
              last_seen_at: timestamp,
              current: z.boolean(),
              device: z.string().nullish(),
            }),
          ),
        }),
        { ...transport, signal },
      ),
    retry: false,
  });

export function changePassword(
  current: string,
  next: string,
  signal: AbortSignal,
) {
  return request(
    '/me/password',
    z.object({
      status: z.literal('password_changed'),
      other_sessions_ended: z.number().int().nonnegative(),
    }),
    {
      ...transport,
      method: 'POST',
      signal,
      body: { current_password: current, new_password: next },
    },
  );
}

export function signOutEverywhere(signal: AbortSignal) {
  return request('/auth/logout-all', z.undefined(), {
    ...transport,
    method: 'POST',
    signal,
  });
}

export function requestAccountDeletion(signal: AbortSignal) {
  return request(
    '/me/data-deletion-request',
    z.object({
      state: z.enum(['requested', 'anonymized']),
      retain_until: timestamp,
    }),
    { ...transport, method: 'POST', signal },
  );
}
