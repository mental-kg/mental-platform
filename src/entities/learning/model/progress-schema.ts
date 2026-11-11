import { z } from 'zod';

const subjectSchema = z.enum(['math', 'analogies', 'reading', 'grammar']);
const nonnegative = z.number().int().nonnegative();
const percent = z.number().int().min(0).max(100).nullable();
const date = z.iso.date();
const accuracySchema = z.strictObject({
  correct: nonnegative,
  total: nonnegative,
  percent,
});

export const learningProgressSchema = z.strictObject({
  today: date,
  dailyMinutes: z.number().int().min(5).max(180),
  goalsSet: z.boolean(),
  todayMinutes: nonnegative,
  streak: z.strictObject({
    current: nonnegative,
    best: nonnegative,
    activeToday: z.boolean(),
  }),
  activity: z.array(
    z.strictObject({
      date,
      minutes: nonnegative,
      activities: nonnegative,
      goalReached: z.boolean(),
    }),
  ),
  accuracy: accuracySchema,
  subjects: z.array(
    z.strictObject({
      id: subjectSchema,
      name: z.string(),
      lessonsCompleted: nonnegative,
      lessonsTotal: nonnegative,
      activitiesCompleted: nonnegative,
      correct: nonnegative,
      total: nonnegative,
      percent,
    }),
  ),
  lastTest: z
    .strictObject({
      score: z.number().int().min(0).max(245),
      maxScore: z.literal(245),
      sections: z.array(
        z.strictObject({
          subjectId: subjectSchema,
          correct: nonnegative,
          total: z.number().int().positive(),
        }),
      ),
    })
    .nullable(),
});

export const learningHistorySchema = z.strictObject({
  items: z.array(
    z.strictObject({
      id: z.string(),
      kind: z.enum(['homework', 'lesson', 'practice']),
      title: z.string(),
      subjectId: subjectSchema,
      correct: nonnegative,
      total: z.number().int().positive(),
      completedAt: z.iso.datetime({ offset: true }),
      minutes: z.number().int().positive(),
    }),
  ),
  total: nonnegative,
  nextOffset: nonnegative.nullable(),
});

export type LearningProgress = z.infer<typeof learningProgressSchema>;
