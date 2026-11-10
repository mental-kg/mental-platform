import { queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
import { questionsSchema } from '../model/schema';
export const questionsOptions = (attemptId: string) =>
  queryOptions({
    queryKey: ['questions', attemptId],
    queryFn: ({ signal }) =>
      request(
        `/attempts/${encodeURIComponent(attemptId)}/questions`,
        questionsSchema,
        { signal },
      ),
    staleTime: Infinity,
    gcTime: 300000,
  });
