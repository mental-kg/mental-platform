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
import { progressOverviewKey } from './progress';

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

export function useSaveLearningGoals(overview = false) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: GoalsInput) => {
      const fields = goalsInputSchema.parse(input);
      if (overview) {
        return request('/me/goal', goalsSchema, {
          ...transport,
          method: 'PATCH',
          body: {
            revision: fields.revision,
            goalScore: fields.mainTargetScore,
            goalScoreRange: fields.mainTargetScoreRange ?? null,
            examDate: fields.examDate,
            minutesPerDay: fields.dailyMinutes,
          },
          signal: new AbortController().signal,
        });
      }
      return request('/learning/goals', goalsSchema, {
        ...transport,
        method: 'PUT',
        body: fields,
        signal: new AbortController().signal,
      });
    },
    onSuccess: (goals) => {
      client.setQueryData<Goals>(key, (previous) =>
        previous && previous.revision > goals.revision ? previous : goals,
      );
      if (overview)
        void client.invalidateQueries({ queryKey: progressOverviewKey });
      void client.invalidateQueries({ queryKey: ['learning-progress'] });
      void client.invalidateQueries({ queryKey: ['learn', 'plan'] });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void client.invalidateQueries({ queryKey: key });
        if (overview)
          void client.invalidateQueries({ queryKey: progressOverviewKey });
      }
    },
    retry: false,
  });
}
