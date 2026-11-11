import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError, request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  studyPlanSchema,
  planCheckSchema,
  planFeedbackSchema,
  planResultSchema,
  planSubmissionSchema,
  type PlanSubmission,
  type StudyPlan,
} from '../model/schema';

const key = ['study-plan-preview'] as const;
const transport = { baseUrl: '/__study-plan', requestedWith: false };
export function studyPlanOptions() {
  return queryOptions({
    queryKey: key,
    enabled: env.studyPlanPreview,
    queryFn: ({ signal }) =>
      request('', studyPlanSchema, { ...transport, signal }),
    staleTime: 0,
    retry: false,
  });
}
export function useSubmitPlanTask() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PlanSubmission) =>
      request('', planResultSchema, {
        ...transport,
        method: 'POST',
        body: planSubmissionSchema.parse(input),
        signal: new AbortController().signal,
      }),
    onSuccess: ({ plan }) =>
      client.setQueryData<StudyPlan>(key, (previous) =>
        previous && previous.revision > plan.revision ? previous : plan,
      ),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void client.invalidateQueries({ queryKey: key });
    },
    retry: false,
  });
}

export function checkPlanAnswer(
  input: { taskId: string; questionId: string; answer: string },
  signal: AbortSignal,
) {
  return request('/check', planFeedbackSchema, {
    ...transport,
    method: 'POST',
    body: planCheckSchema.parse(input),
    signal,
  });
}
