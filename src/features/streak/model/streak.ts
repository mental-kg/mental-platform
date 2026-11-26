import {
  queryOptions,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import { z } from 'zod';
import { learningProgressOptions } from '@/entities/learning';
import { ApiError, request } from '@/shared/api';
import { env } from '@/shared/config';
import { pluralRu } from '@/shared/lib/plural-ru';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
const count = z.number().int().nonnegative();
const streakSchema = z.strictObject({
  current: count,
  best: count,
  doneToday: z.boolean(),
  week: z
    .array(z.strictObject({ date: z.iso.date(), done: z.boolean() }))
    .length(7),
});
const calendarSchema = z.strictObject({
  month: z.string(),
  activeDates: z.array(z.iso.date()),
  activeDaysCount: count,
});
export type Streak = z.infer<typeof streakSchema>;
export const milestones = [3, 7, 14, 30, 50, 100, 365];

function streakOptions() {
  return queryOptions({
    queryKey: ['streak', 'overview'],
    queryFn: ({ signal }) =>
      request('/me/streak', streakSchema, { ...transport, signal }),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  });
}

export function streakCalendarOptions(month: string) {
  return queryOptions({
    queryKey: ['streak', 'calendar', month],
    queryFn: ({ signal }) =>
      request(
        `/me/streak/calendar?month=${encodeURIComponent(month)}`,
        calendarSchema,
        {
          ...transport,
          signal,
        },
      ),
    staleTime: 60_000,
    retry: false,
  });
}

export function refreshStreak(client: QueryClient) {
  void client.invalidateQueries({ queryKey: ['streak'] });
}

export function useStreak() {
  const summary = useQuery(streakOptions());
  const legacy =
    summary.error instanceof ApiError && summary.error.status === 404;
  const progress = useQuery({ ...learningProgressOptions(), enabled: legacy });
  const cached = progress.data;
  const fallback: Streak | undefined =
    legacy && cached
      ? {
          current: cached.streak.current,
          best: cached.streak.best,
          doneToday: cached.streak.activeToday,
          week: cached.activity.map((day) => ({
            date: day.date,
            done: day.activities > 0 || day.minutes > 0,
          })),
        }
      : undefined;
  return {
    data: summary.data ?? fallback,
    pending: legacy ? progress.isPending : summary.isPending,
    retry: () => void (legacy ? progress.refetch() : summary.refetch()),
  };
}

export function dayCount(days: number) {
  return `${String(days)} ${dayUnit(days)}`;
}

export function dayUnit(days: number) {
  return pluralRu(days, ['день', 'дня', 'дней']);
}

export function toUtcDate(value: string) {
  return new Date(value + 'T00:00:00Z');
}

export const longDate = new Intl.DateTimeFormat('ru', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
