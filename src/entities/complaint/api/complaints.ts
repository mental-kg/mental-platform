import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/api';
import { env } from '@/shared/config';

const timestamp = z.iso.datetime({ offset: true });
const complaint = z.object({
  id: z.uuid(),
  status: z.enum(['new', 'in_progress', 'fixed', 'rejected']),
  item_ref: z.string(),
  text: z.string(),
  reply: z.string().nullable(),
  created_at: timestamp,
  resolved_at: timestamp.nullable(),
});
const draft = z.object({
  item_ref: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
});
const transport = { baseUrl: env.authApiUrl, requestedWith: false };

export const complaintsOptions = () =>
  queryOptions({
    queryKey: ['complaints'],
    queryFn: ({ signal }) =>
      request('/complaints', z.object({ items: z.array(complaint) }), {
        ...transport,
        signal,
      }),
    retry: false,
  });

export function sendComplaint(
  itemRef: string,
  text: string,
  signal: AbortSignal,
) {
  return request('/complaints', complaint, {
    ...transport,
    method: 'POST',
    body: draft.parse({ item_ref: itemRef, text }),
    signal,
  });
}
