import {
  queryOptions,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import { z } from 'zod';
import { refreshStudyProgress, streakQueryKey } from '@/entities/learning';
import { learnTodayOptions } from '@/entities/learning-path';
import { request } from '@/shared/api';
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
    queryKey: [...streakQueryKey, 'overview'],
    queryFn: ({ signal }) =>
      request('/me/streak', streakSchema, { ...transport, signal }),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  });
}

export function streakCalendarOptions(month: string) {
  return queryOptions({
    queryKey: [...streakQueryKey, 'calendar', month],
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
  refreshStudyProgress(client);
  void client.invalidateQueries({ queryKey: learnTodayOptions().queryKey });
}

export function useStreak() {
  const summary = useQuery(streakOptions());
  return {
    data: summary.data,
    pending: summary.isPending,
    retry: () => void summary.refetch(),
  };
}

export function dayCount(days: number) {
  return `${String(days)} ${dayUnit(days)}`;
}

export function dayUnit(days: number) {
  return pluralRu(days, ['день', 'дня', 'дней']);
}

export function streakStatus({ current, doneToday }: Streak) {
  if (doneToday) return 'Занятие сегодня засчитано.';
  return current > 0
    ? 'Пройди занятие сегодня, чтобы продолжить серию.'
    : 'Пройди занятие, чтобы начать серию.';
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
