import { queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  practiceAnswerInputSchema,
  practiceAnswerSchema,
  practiceAttemptSchema,
  practicePassagesSchema,
  practiceResultSchema,
  practiceSetsSchema,
  type PracticeAnswerInput,
} from './schema';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
export function practiceSetsOptions() {
  return queryOptions({
    queryKey: ['practice-sets'],
    queryFn: ({ signal }) =>
      request('/practice/sets', practiceSetsSchema, { ...transport, signal }),
    retry: false,
  });
}
export function practiceAttemptOptions(id: string) {
  return queryOptions({
    queryKey: ['practice-attempt', id],
    queryFn: ({ signal }) =>
      request(
        `/practice/attempts/${encodeURIComponent(id)}`,
        practiceAttemptSchema,
        { ...transport, signal },
      ),
    retry: false,
  });
}
export function practicePassagesOptions(id: string) {
  return queryOptions({
    queryKey: ['practice-passages', id],
    queryFn: ({ signal }) =>
      request(
        `/practice/attempts/${encodeURIComponent(id)}/passages`,
        practicePassagesSchema,
        { ...transport, signal },
      ),
    retry: false,
  });
}
export function startPractice(setId: string, signal: AbortSignal) {
  return request(
    `/practice/sets/${encodeURIComponent(setId)}/attempts`,
    practiceAttemptSchema,
    {
      ...transport,
      method: 'POST',
      signal,
    },
  );
}
export function submitPracticeAnswer(
  attemptId: string,
  input: PracticeAnswerInput,
  signal: AbortSignal,
) {
  return request(
    `/practice/attempts/${encodeURIComponent(attemptId)}/answers`,
    practiceAnswerSchema,
    {
      ...transport,
      method: 'POST',
      body: practiceAnswerInputSchema.parse(input),
      signal,
    },
  );
}
export function finishPractice(attemptId: string, signal: AbortSignal) {
  return request(
    `/practice/attempts/${encodeURIComponent(attemptId)}/finish`,
    practiceResultSchema,
    {
      ...transport,
      method: 'POST',
      signal,
    },
  );
}
