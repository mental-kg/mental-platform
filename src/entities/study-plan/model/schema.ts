import { z } from 'zod';

export const planStatusSchema = z.enum([
  'new',
  'attempted',
  'familiar',
  'proficient',
  'mastered',
]);
export const planTheoryStepSchema = z.object({
  title: z.string(),
  body: z.string(),
  scene: z.enum(['fraction', 'reading', 'analogy']),
  stage: z.number().int().min(0).max(2),
  labels: z.array(z.string()),
});
export const planCheckSchema = z.object({
  taskId: z.string(),
  questionId: z.string(),
  answer: z.string(),
});
export const planFeedbackSchema = z.object({
  questionId: z.string(),
  correct: z.boolean(),
  explanation: z.string(),
});
export type PlanTheoryStep = z.infer<typeof planTheoryStepSchema>;
const mediaUrlSchema = z.string().regex(/^(?:\/(?!\/)|https:\/\/)/);
export const planVideoSchema = z.object({
  title: z.string().min(1),
  src: mediaUrlSchema,
  poster: mediaUrlSchema,
  captions: mediaUrlSchema,
  transcript: z.string(),
  chapters: z.array(
    z.object({ time: z.number().nonnegative(), title: z.string() }),
  ),
});
export const planTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  unitId: z.string(),
  subject: z.string(),
  kind: z.enum(['theory', 'exercise', 'quiz']),
  minutes: z.number().int().positive(),
  due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: planStatusSchema,
  body: z.string(),
  theory: z.array(planTheoryStepSchema).default([]),
  video: planVideoSchema.optional(),
  questions: z.array(
    z.object({
      id: z.string(),
      prompt: z.string(),
      kind: z.enum(['choice', 'input']).default('choice'),
      options: z.array(z.object({ id: z.string(), text: z.string() })),
    }),
  ),
  reason: z.string().nullish(),
  firstTry: z
    .object({
      correct: z.number().int().nonnegative(),
      total: z.number().int().nonnegative(),
    })
    .nullish(),
});
export const studyPlanSchema = z.object({
  revision: z.number().int().nonnegative(),
  today: z.string(),
  units: z.array(
    z.object({ id: z.string(), title: z.string(), subject: z.string() }),
  ),
  tasks: z.array(planTaskSchema),
  outlook: z.object({ message: z.string() }).nullish(),
});
export const planSubmissionSchema = z.object({
  revision: z.number().int().nonnegative(),
  taskId: z.string(),
  answers: z.record(z.string(), z.string()),
});
export const planResultSchema = z.object({
  plan: studyPlanSchema,
  complete: z.boolean(),
  feedback: z.array(
    z.object({
      questionId: z.string(),
      correct: z.boolean(),
      explanation: z.string(),
    }),
  ),
});
export type PlanTask = z.infer<typeof planTaskSchema>;
export type StudyPlan = z.infer<typeof studyPlanSchema>;
export type PlanSubmission = z.infer<typeof planSubmissionSchema>;
export type PlanStatus = z.infer<typeof planStatusSchema>;
