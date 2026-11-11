import { z } from 'zod';

export const lessonArtSchema = z.enum([
  'quarters',
  'hundred',
  'discount',
  'half',
  'three-quarters',
]);
const theorySchema = z.object({
  title: z.string(),
  body: z.string(),
  formula: z.string(),
  art: lessonArtSchema,
});
const feedbackSchema = z.object({
  correct: z.boolean(),
  optionId: z.string(),
  correctOptionId: z.string(),
  explanation: z.string(),
});
export const lessonSnapshotSchema = z.object({
  revision: z.number().int().nonnegative(),
  title: z.string(),
  phase: z.enum([
    'intro',
    'theory',
    'question',
    'review-intro',
    'review',
    'result',
  ]),
  theoryIndex: z.number().int().nonnegative(),
  theories: z.array(theorySchema).min(1),
  question: z
    .object({
      id: z.string(),
      prompt: z.string(),
      art: lessonArtSchema.optional(),
      theoryIndex: z.number().int().nonnegative(),
      options: z
        .array(
          z.object({
            id: z.string(),
            text: z.string(),
            art: lessonArtSchema.optional(),
          }),
        )
        .min(2),
    })
    .nullable(),
  feedback: feedbackSchema.nullable(),
  answered: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  correct: z.number().int().nonnegative(),
  mistakes: z.number().int().nonnegative(),
  reviewed: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
  streak: z.number().int().nonnegative(),
});
export const lessonActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('answer'),
    revision: z.number().int().nonnegative(),
    optionId: z.string().min(1),
  }),
  z.object({
    action: z.literal('start'),
    entry: z.enum(['lesson', 'theory']).optional(),
    revision: z.number().int().nonnegative(),
  }),
  z.object({
    action: z.enum(['continue', 'restart']),
    revision: z.number().int().nonnegative(),
  }),
]);
export type LessonSnapshot = z.infer<typeof lessonSnapshotSchema>;
export type LessonAction = z.infer<typeof lessonActionSchema>;
export type LessonArt = z.infer<typeof lessonArtSchema>;
