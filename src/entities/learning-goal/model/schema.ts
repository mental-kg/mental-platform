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

export const goalsInputSchema = z.strictObject({
  revision: z.number().int().nonnegative(),
  mainTargetScore: z.number().int().min(110).max(245).nullable(),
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
