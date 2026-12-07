import {
  infiniteQueryOptions,
  queryOptions,
  type QueryClient,
} from '@tanstack/react-query';
import { request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  learningHistorySchema,
  learningProgressSchema,
} from '../model/progress-schema';
import {
  progressHistorySchema,
  progressOverviewSchema,
} from '../model/progress-overview-schema';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };

export const progressOverviewKey = ['progress', 'overview'] as const;
export const streakQueryKey = ['streak'] as const;

export function refreshStudyProgress(client: QueryClient) {
  void client.invalidateQueries({ queryKey: streakQueryKey });
  void client.invalidateQueries({ queryKey: progressOverviewKey });
  void client.invalidateQueries({
    queryKey: learningProgressOptions().queryKey,
  });
}

export function progressOverviewOptions() {
  return queryOptions({
    queryKey: progressOverviewKey,
    queryFn: ({ signal }) =>
      request('/progress/overview', progressOverviewSchema, {
        ...transport,
        signal,
      }),
    staleTime: 0,
    retry: false,
  });
}

export function progressHistoryOptions() {
  return infiniteQueryOptions({
    queryKey: ['progress', 'history'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      request(
        `/progress/history?offset=${String(pageParam)}`,
        progressHistorySchema,
        { ...transport, signal },
      ),
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    staleTime: 0,
    retry: false,
  });
}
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
