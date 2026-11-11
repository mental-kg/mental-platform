import { z } from 'zod';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { request, retryQuery } from '@/shared/api';
import { env } from '@/shared/config';
import { snapshotSchema } from '../model/schema';
const timestamp = z.iso.datetime({ offset: true });
export const attemptHistorySchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      variant: z.enum(['short', 'full']).nullable(),
      status: z.enum(['in_progress', 'completed']),
      started_at: timestamp,
      completed_at: timestamp.nullable(),
      score: z
        .object({
          points: z.number().int(),
          score_kind: z.literal('training_estimate'),
        })
        .nullable(),
    }),
  ),
  next_cursor: z.uuid().nullable(),
  server_now: timestamp,
});
export const entitlementsSchema = z.object({
  access_level: z.enum(['free', 'premium']),
  expires_at: timestamp.nullable(),
  capabilities: z.record(z.string(), z.boolean()),
  server_now: timestamp,
});
const transport = { baseUrl: env.authApiUrl, requestedWith: false };
export function accountActiveOptions() {
  return queryOptions({
    queryKey: ['account-active-attempt'],
    queryFn: ({ signal }) =>
      request(
        '/mock-exam/attempts/active',
        z.object({ attempt: snapshotSchema.nullable() }),
        {
          ...transport,
          signal,
        },
      ),
    staleTime: 0,
    retry: retryQuery,
  });
}
// Account views use only the authenticated cookie: never fall back to a saved guest ID.
export function accountHistoryOptions() {
  return infiniteQueryOptions({
    queryKey: ['account-attempts'],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      request(
        `/mock-exam/attempts?limit=10${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
        attemptHistorySchema,
        { ...transport, signal },
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    staleTime: 30_000,
    retry: retryQuery,
  });
}
export function entitlementsOptions() {
  return queryOptions({
    queryKey: ['account-entitlements'],
    queryFn: ({ signal }) =>
      request('/mock-exam/entitlements', entitlementsSchema, {
        ...transport,
        signal,
      }),
    staleTime: 30_000,
    retry: retryQuery,
  });
}
export type AccountAttempt = z.infer<
  typeof attemptHistorySchema
>['items'][number];
