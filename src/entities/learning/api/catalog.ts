import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';
import { request, retryQuery } from '@/shared/api';
import { env } from '@/shared/config';
const transport = { baseUrl: env.authApiUrl, requestedWith: false };
const sectionSchema = z.object({
  section: z.string(),
  subject: z.string(),
  count: z.number().int().nonnegative(),
});
const topicSchema = z.object({
  section: z.string(),
  topic: z.string(),
  count: z.number().int().nonnegative(),
});
export function bankSectionsOptions() {
  return queryOptions({
    queryKey: ['bank-sections'],
    queryFn: ({ signal }) =>
      request('/bank/sections', z.array(sectionSchema), {
        ...transport,
        signal,
      }),
    staleTime: 300_000,
    retry: retryQuery,
  });
}
export function bankTopicsOptions(section: string) {
  return queryOptions({
    queryKey: ['bank-topics', section],
    queryFn: ({ signal }) =>
      request(
        `/bank/topics?section=${encodeURIComponent(section)}`,
        z.array(topicSchema),
        { ...transport, signal },
      ),
    enabled: Boolean(section),
    staleTime: 300_000,
    retry: retryQuery,
  });
}
export const sectionLabels: Record<string, string> = {
  math_compare: 'Математика · сравнение величин',
  math_choice: 'Математика · задачи',
  math_subject: 'Предметная математика',
  physics: 'Физика',
  chemistry: 'Химия',
  biology: 'Биология',
  verbal: 'Аналогии и дополнение предложений',
  reading: 'Чтение и понимание',
  grammar: 'Практическая грамматика',
};
