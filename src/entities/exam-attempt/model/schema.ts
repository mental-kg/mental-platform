import { z } from 'zod';
export const answerSchema = z.object({
  optionId: z.string(),
  sequence: z.number().int().positive(),
});
export const answersSchema = z.record(z.string(), answerSchema);
export const attemptSchema = z.object({
  id: z.uuid(),
  status: z.enum(['active', 'completed']),
  startedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  serverNow: z.iso.datetime(),
  answers: answersSchema,
  maxCorrectionsPerQuestion: z
    .number()
    .int()
    .nonnegative()
    .nullable()
    .optional(),
  questionSetVersion: z.string().optional(),
});
export const resultSchema = z.object({
  attemptId: z.uuid(),
  correct: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  answered: z.number().int().nonnegative(),
  completedAt: z.iso.datetime(),
  demo: z.boolean(),
});
export const activeAttemptSchema = z.object({ attemptId: z.uuid().nullable() });
export type Answer = z.infer<typeof answerSchema>;
export type Answers = z.infer<typeof answersSchema>;
export type Attempt = z.infer<typeof attemptSchema>;
export type TimedAttempt = Attempt & { receivedAt: number };
