import { queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  activityCompletionSchema,
  lessonSchema,
  tryResultSchema,
} from '../model/schema';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };

export const lessonOptions = (id: string) =>
  queryOptions({
    queryKey: ['course-lesson', id],
    queryFn: ({ signal }) =>
      request(`/lessons/${encodeURIComponent(id)}`, lessonSchema, {
        ...transport,
        signal,
      }),
  });

export function checkLessonExample(
  id: string,
  latex: string,
  signal: AbortSignal,
) {
  return request(`/lessons/${encodeURIComponent(id)}/try`, tryResultSchema, {
    ...transport,
    method: 'POST',
    body: { latex },
    signal,
  });
}

export function completeLesson(
  id: string,
  answers: Record<string, string>,
  signal: AbortSignal,
) {
  return request('/learning/activities/complete', activityCompletionSchema, {
    ...transport,
    method: 'POST',
    body: { kind: 'lesson', itemId: id, answers },
    signal,
  });
}
