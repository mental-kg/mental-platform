import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/shared/config';
import { request, retryQuery } from '@/shared/api';
import {
  activityCompletionSchema,
  completeActivityInputSchema,
  learningOverviewSchema,
  learningProfileInputSchema,
  type CompleteActivityInput,
  type LearningProfileInput,
} from '../model/schema';

const learningKey = ['learning'] as const;

export function useLearning() {
  return useQuery({
    enabled: env.learningDemo,
    queryKey: learningKey,
    queryFn: ({ signal }) =>
      request('/learning', learningOverviewSchema, { signal }),
    retry: retryQuery,
    staleTime: 30_000,
  });
}

export function useCompleteActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CompleteActivityInput) =>
      request('/learning/activities/complete', activityCompletionSchema, {
        method: 'POST',
        body: completeActivityInputSchema.parse(input),
        signal: new AbortController().signal,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: learningKey }),
  });
}

export function useUpdateLearningProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LearningProfileInput) =>
      request('/learning/profile', learningOverviewSchema.shape.profile, {
        method: 'PUT',
        body: learningProfileInputSchema.parse(input),
        signal: new AbortController().signal,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: learningKey }),
  });
}
