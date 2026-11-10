import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
export const mathExamSchema = z.object({
  id: z.literal('ort-math-part1'),
  title: z.string(),
  locale: z.literal('ru'),
  durationSeconds: z.literal(1800),
  totalQuestions: z.literal(30),
  maxCorrectionsPerQuestion: z.literal(1),
  status: z.literal('available'),
  demo: z.boolean(),
});
export const mathExamOptions = () =>
  queryOptions({
    queryKey: ['exam', 'ort-math-part1'],
    queryFn: ({ signal }) =>
      request('/v1/exams/ort-math-part1', mathExamSchema, { signal }),
    staleTime: 300000,
  });
