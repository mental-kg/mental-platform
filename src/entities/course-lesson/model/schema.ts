import { z } from 'zod';
import { figureSchema } from '@/shared/lib/math-visuals';

const courseIdentity = z.object({
  id: z.string(),
  title: z.string(),
  subject: z.string(),
  published: z.boolean(),
});
const lessonIdentity = z.object({
  id: z.string(),
  kind: z.enum(['lesson', 'check', 'final']),
  title: z.string(),
  minutes: z.number().int().positive(),
});
const lessonSummary = lessonIdentity.extend({
  ready: z.boolean(),
  questionsAvailable: z.number().int().nonnegative(),
});
const option = z.object({ id: z.string(), text: z.string() });

export const coursesSchema = z.object({
  items: z.array(
    courseIdentity.extend({
      unitCount: z.number().int().nonnegative(),
      lessonCount: z.number().int().nonnegative(),
    }),
  ),
});
export const courseSchema = courseIdentity.extend({
  units: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      lessons: z.array(lessonSummary),
    }),
  ),
  final: lessonSummary,
});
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
  explanations: z.array(
    z.object({
      questionId: z.string(),
      correctOptionId: z.string(),
      explanation: z.string(),
    }),
  ),
});
