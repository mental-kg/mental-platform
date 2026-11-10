import { z } from 'zod';
const option = z.enum(['A', 'B', 'C', 'D']);
export const mathAnswerSchema = z.object({
  questionId: z.string(),
  selectedOption: option,
  changeCount: z.number().int().min(0).max(1),
  remainingCorrections: z.number().int().min(0).max(1),
  ackSequence: z.number().int().min(1).max(2),
  updatedAt: z.iso.datetime(),
});
export const mathAttemptSchema = z.object({
  attemptId: z.uuid(),
  examId: z.literal('ort-math-part1'),
  status: z.enum(['in_progress', 'completed', 'expired']),
  startedAt: z.iso.datetime(),
  deadlineAt: z.iso.datetime(),
  serverNow: z.iso.datetime(),
  questionSetVersion: z.string().min(1),
  maxCorrectionsPerQuestion: z.literal(1),
  answers: z.record(z.string(), mathAnswerSchema),
});
export const mathResultSchema = z
  .object({
    attemptId: z.uuid(),
    status: z.enum(['completed', 'expired']),
    correctCount: z.number().int().min(0).max(30),
    wrongCount: z.number().int().min(0).max(30),
    skippedCount: z.number().int().min(0).max(30),
    answeredCount: z.number().int().min(0).max(30),
    accuracyPct: z.number().min(0).max(100),
    durationSec: z.number().int().min(0).max(1800),
    completedAt: z.iso.datetime(),
    demo: z.literal(true).or(z.literal(false)),
    questions: z
      .array(
        z.object({
          questionId: z.string(),
          topic: z.string(),
          selectedOption: option.nullable(),
          correctOption: option,
          explanationRu: z.string().min(1),
          outcome: z.enum(['correct', 'wrong', 'skipped']),
        }),
      )
      .length(30),
    topics: z.array(
      z.object({
        topic: z.string(),
        total: z.number().int().positive(),
        correct: z.number().int().nonnegative(),
        wrong: z.number().int().nonnegative(),
        skipped: z.number().int().nonnegative(),
      }),
    ),
  })
  .refine(
    (r) =>
      r.correctCount + r.wrongCount + r.skippedCount === 30 &&
      r.answeredCount === r.correctCount + r.wrongCount,
    'Inconsistent result totals',
  );
export type MathAttempt = z.infer<typeof mathAttemptSchema>;
export type MathResult = z.infer<typeof mathResultSchema>;
