import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  learningHistorySchema,
  learningProgressSchema,
} from '../model/progress-schema';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
export function learningProgressOptions() {
  return queryOptions({
    queryKey: ['learning-progress'],
    queryFn: ({ signal }) =>
      request('/learning/progress', learningProgressSchema, {
        ...transport,
        signal,
      }),
    retry: false,
  });
}
export function learningHistoryOptions() {
  return infiniteQueryOptions({
    queryKey: ['learning-history'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      request(
        `/learning/history?offset=${String(pageParam)}`,
        learningHistorySchema,
        { ...transport, signal },
      ),
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    retry: false,
  });
}
