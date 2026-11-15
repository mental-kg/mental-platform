import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError, request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  goalsInputSchema,
  goalsSchema,
  type Goals,
  type GoalsInput,
} from '../model/goals-schema';

const key = ['learning-goals'] as const;
const transport = { baseUrl: env.authApiUrl, requestedWith: false };

export function learningGoalsOptions() {
  return queryOptions({
    queryKey: key,
    queryFn: ({ signal }) =>
      request('/learning/goals', goalsSchema, { ...transport, signal }),
    retry: false,
  });
}

export function useSaveLearningGoals() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: GoalsInput) =>
      request('/learning/goals', goalsSchema, {
        ...transport,
        method: 'PUT',
        body: goalsInputSchema.parse(input),
        signal: new AbortController().signal,
      }),
    onSuccess: (goals) => {
      client.setQueryData<Goals>(key, (previous) =>
        previous && previous.revision > goals.revision ? previous : goals,
      );
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void client.invalidateQueries({ queryKey: key });
    },
    retry: false,
  });
}
