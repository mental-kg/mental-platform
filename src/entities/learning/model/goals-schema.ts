import { z } from 'zod';

export const goalSubjectSchema = z.enum([
  'math',
  'physics',
  'chemistry',
  'biology',
  'geography',
  'history_kg',
  'russian_language',
  'kyrgyz_language',
  'english',
  'literature',
]);

export const targetScoreRangeSchema = z.enum([
  '110',
  '130_150',
  '150_180',
  '180_plus',
]);

export const goalsInputSchema = z.strictObject({
  revision: z.number().int().nonnegative(),
  mainTargetScore: z.number().int().min(110).max(245).nullable(),
  // Диапазон из анкеты на сайте; старый сервер поля не знает, поэтому необязательное.
  mainTargetScoreRange: targetScoreRangeSchema.nullable().optional(),
  subjectTargets: z.partialRecord(
    goalSubjectSchema,
    z.number().int().min(0).max(100),
  ),
  examDate: z.iso.date().nullable(),
  dailyMinutes: z.number().int().min(5).max(180).nullable(),
});

export const goalsSchema = goalsInputSchema.extend({
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
  notice: z.string(),
});

export type Goals = z.infer<typeof goalsSchema>;
export type GoalsInput = z.infer<typeof goalsInputSchema>;
