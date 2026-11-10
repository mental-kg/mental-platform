import { z } from 'zod';

export const learningSubjectIdSchema = z.enum([
  'math',
  'analogies',
  'reading',
  'grammar',
]);
export const learningKindSchema = z.enum(['homework', 'lesson', 'practice']);
export const learningQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  options: z
    .array(z.object({ id: z.string().min(1), text: z.string().min(1) }))
    .min(2),
});
export const learningProfileInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  grade: z.enum(['9', '10', '11', 'graduate']),
  targetScore: z.number().int().min(110).max(245),
  dailyMinutes: z.number().int().min(5).max(180),
});
const activityFields = {
  id: z.string().min(1),
  subjectId: learningSubjectIdSchema,
  title: z.string(),
  minutes: z.number().int().positive(),
  questions: z.array(learningQuestionSchema).min(1),
};
export const learningOverviewSchema = z.object({
  profile: learningProfileInputSchema.extend({ phone: z.string() }),
  subjects: z.array(
    z.object({ id: learningSubjectIdSchema, name: z.string() }),
  ),
  lessons: z.array(
    z.object({
      ...activityFields,
      summary: z.string(),
      body: z.array(z.string()),
      completed: z.boolean(),
    }),
  ),
  homework: z.array(
    z.object({
      ...activityFields,
      description: z.string(),
      dueDate: z.iso.date(),
      completed: z.boolean(),
    }),
  ),
  practice: z.array(z.object(activityFields)),
  history: z.array(
    z.object({
      id: z.string(),
      kind: learningKindSchema,
      title: z.string(),
      subjectId: learningSubjectIdSchema,
      correct: z.number().int().nonnegative(),
      total: z.number().int().positive(),
      completedAt: z.iso.datetime(),
      minutes: z.number().int().positive(),
    }),
  ),
  lastTest: z.object({
    score: z.number().int().min(0).max(245),
    maxScore: z.literal(245),
    sections: z.array(
      z.object({
        subjectId: learningSubjectIdSchema,
        correct: z.number().int().nonnegative(),
        total: z.number().int().positive(),
      }),
    ),
  }),
  activity: z.array(
    z.object({ date: z.iso.date(), minutes: z.number().int().nonnegative() }),
  ),
});
export const completeActivityInputSchema = z.object({
  kind: learningKindSchema,
  itemId: z.string().min(1),
  answers: z.record(z.string(), z.string().min(1)),
});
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

export type LearningSubjectId = z.infer<typeof learningSubjectIdSchema>;
export type LearningKind = z.infer<typeof learningKindSchema>;
export type LearningQuestion = z.infer<typeof learningQuestionSchema>;
export type LearningOverview = z.infer<typeof learningOverviewSchema>;
export type LearningProfileInput = z.infer<typeof learningProfileInputSchema>;
export type CompleteActivityInput = z.infer<typeof completeActivityInputSchema>;
export type ActivityCompletion = z.infer<typeof activityCompletionSchema>;
