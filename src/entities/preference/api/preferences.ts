import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { z } from 'zod';
import { env } from '@/shared/config';
import { request } from '@/shared/api';

const key = ['account-preferences'] as const;
const transport = { baseUrl: env.authApiUrl, requestedWith: false };
const dailyGoal = z.union([z.literal(10), z.literal(15), z.literal(20)]);
const editable = z.object({
  language: z.enum(['ru', 'ky']),
  daily_goal_minutes: dailyGoal,
  reminders: z.boolean(),
  reminder_time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  weekly_report: z.boolean(),
  new_courses: z.boolean(),
  sound: z.boolean(),
});
const settings = editable.extend({
  updated_at: z.iso.datetime({ offset: true }).nullable(),
});
const preferencePatch = editable.partial();
export type Preferences = z.infer<typeof settings>;

export const preferencesOptions = () =>
  queryOptions({
    queryKey: key,
    queryFn: ({ signal }) =>
      request('/me/settings', settings, { ...transport, signal }),
    staleTime: 60_000,
    retry: false,
  });

export function useUpdatePreferences() {
  const client = useQueryClient();
  return useMutation({
    scope: { id: 'account-preferences' },
    mutationFn: (changes: z.infer<typeof preferencePatch>) =>
      request('/me/settings', settings, {
        ...transport,
        method: 'PATCH',
        body: preferencePatch.parse(changes),
        signal: new AbortController().signal,
      }),
    onSuccess: (value) => {
      client.setQueryData(key, value);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: key });
    },
  });
}
