import { z } from 'zod';
import { streakChangeSchema } from '@/shared/lib/streak-change';
import { figureSchema } from '@/shared/lib/math-visuals';

const lessonIdentity = z.object({
  id: z.string(),
  kind: z.enum(['lesson', 'check', 'final']),
  title: z.string(),
  minutes: z.number().int().positive(),
});
const option = z.object({ id: z.string(), text: z.string() });
const passageText = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()),
});
export const lessonSchema = lessonIdentity.extend({
  courseId: z.string(),
  concept: z.string().nullish(),
  example: z
    .object({
      problem: z.string(),
      steps: z.array(z.string()),
      answer: z.string(),
    })
    .nullish(),
  try: z
    .object({
      problem: z.string(),
      hint: z.string(),
      answerFormat: z.object({ kind: z.string() }).nullish(),
    })
    .nullish(),
  pitfall: z.string().nullish(),
  questions: z.array(
    z.object({
      id: z.string(),
      stem: z.string(),
      columnA: z.string().nullish(),
      columnB: z.string().nullish(),
      passageId: z.string().nullish(),
      options: z.array(option),
      answerKind: z.literal('input').nullish(),
      figure: figureSchema.optional(),
    }),
  ),
  passages: z
    .array(
      passageText.extend({
        id: z.string(),
        paragraphs: z.array(z.string()).nullish(),
        textA: passageText.nullish(),
        textB: passageText.nullish(),
        attribution: z.string().nullish(),
      }),
    )
    .default([]),
});
export const tryResultSchema = z.object({
  correct: z.boolean(),
  understood: z.string(),
  explanation: z.string(),
  answer: z.string().nullable(),
});
export type Lesson = z.infer<typeof lessonSchema>;

export const activityCompletionSchema = z.object({
  correct: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  completed: z.boolean(),
  streak: streakChangeSchema.nullish(),
  explanations: z.array(
    z.object({
      questionId: z.string(),
      correctOptionId: z.string(),
      explanation: z.string(),
    }),
  ),
});
