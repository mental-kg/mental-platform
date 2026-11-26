import { z } from 'zod';
import { streakChangeSchema } from '@/shared/lib/streak-change';
import { visualFields } from '@/shared/lib/math-visuals';

const passageText = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()),
});
export const practicePassagesSchema = z.object({
  passages: z.array(
    passageText.extend({
      id: z.string(),
      paragraphs: z.array(z.string()).nullable(),
      textA: passageText.nullable(),
      textB: passageText.nullable(),
      attribution: z.string().nullable(),
    }),
  ),
  questions: z.array(
    z.object({
      questionId: z.string(),
      passageId: z.string().nullable(),
    }),
  ),
});

const optionIdSchema = z.enum(['А', 'Б', 'В', 'Г', 'Д']);
const optionSchema = z.strictObject({ id: optionIdSchema, text: z.string() });
const reviewSchema = z.strictObject({
  ...visualFields,
  selectedOptionId: optionIdSchema,
  correct: z.boolean(),
  correctOptionId: optionIdSchema,
  correctText: z.string(),
  explanation: z.string(),
  explanationKind: z.enum(['option', 'solution']),
  mistake: z.string().nullable(),
  solution: z.string(),
});
const progressSchema = z.strictObject({
  answered: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});
const explanationSchema = z.strictObject({
  questionId: z.string(),
  correct: z.boolean(),
  correctOptionId: optionIdSchema,
  explanation: z.string(),
});
export const practiceResultSchema = z.strictObject({
  attemptId: z.uuid(),
  setId: z.string(),
  correct: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  completed: z.literal(true),
  finishedAt: z.iso.datetime({ offset: true }),
  streak: streakChangeSchema.nullish(),
  explanations: z.array(explanationSchema),
});
const questionSchema = z.strictObject({
  ...visualFields,
  id: z.string(),
  position: z.number().int().positive(),
  topic: z.string(),
  prompt: z.string(),
  stem: z.string(),
  columnA: z.string().nullable(),
  columnB: z.string().nullable(),
  options: z.array(optionSchema),
  review: reviewSchema.nullable(),
});
export const practiceAttemptSchema = z.strictObject({
  id: z.uuid(),
  setId: z.string(),
  subjectId: z.string(),
  title: z.string(),
  minutes: z.number().int().positive(),
  number: z.number().int().positive(),
  status: z.enum(['active', 'finished']),
  startedAt: z.iso.datetime({ offset: true }),
  finishedAt: z.iso.datetime({ offset: true }).nullable(),
  questions: z.array(questionSchema),
  progress: progressSchema,
  result: practiceResultSchema.nullable(),
});
const lastResultSchema = z.strictObject({
  attemptId: z.uuid(),
  correct: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  finishedAt: z.iso.datetime({ offset: true }),
});
const setSchema = z.strictObject({
  id: z.string(),
  subjectId: z.string(),
  title: z.string(),
  group: z.enum(['main', 'subject']),
  minutes: z.number().int().positive(),
  questionCount: z.number().int().nonnegative(),
  available: z.boolean(),
  activeAttemptId: z.uuid().nullable(),
  lastResult: lastResultSchema.nullable(),
});
export const practiceSetsSchema = z.strictObject({ sets: z.array(setSchema) });
export const practiceAnswerInputSchema = z.strictObject({
  questionId: z.string(),
  optionId: optionIdSchema,
});
export const practiceAnswerSchema = z.strictObject({
  questionId: z.string(),
  review: reviewSchema,
  progress: progressSchema,
});
export type PracticeSet = z.infer<typeof setSchema>;
export type PracticeAttempt = z.infer<typeof practiceAttemptSchema>;
export type PracticeAnswerInput = z.infer<typeof practiceAnswerInputSchema>;
