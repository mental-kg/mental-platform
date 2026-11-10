import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/api';
import {
  comparisonQuestionSchema,
  comparisonQuestionsSchema,
} from '../model/comparison';
export const comparisonQuestionsOptions = (id: string) =>
  queryOptions({
    queryKey: ['math-questions', id],
    queryFn: ({ signal }) =>
      request(
        `/v1/exam-attempts/${encodeURIComponent(id)}/questions`,
        comparisonQuestionsSchema,
        { signal },
      ),
    staleTime: Infinity,
  });
export const comparisonExampleOptions = () =>
  queryOptions({
    queryKey: ['math-example'],
    queryFn: ({ signal }) =>
      request('/v1/exams/ort-math-part1/example', comparisonQuestionSchema, {
        signal,
      }),
    staleTime: Infinity,
  });
export const exampleExplanationOptions = (enabled: boolean) =>
  queryOptions({
    queryKey: ['math-example-explanation'],
    queryFn: ({ signal }) =>
      request(
        '/v1/exams/ort-math-part1/example/explanation',
        z.object({ explanation: z.string() }),
        { signal },
      ),
    enabled,
    staleTime: Infinity,
  });
