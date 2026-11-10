import { z } from 'zod';
export const examSchema = z.object({
  id: z.literal('ort'),
  title: z.string(),
  description: z.string(),
  durationSeconds: z.number().int().positive(),
  questionCount: z.number().int().nonnegative(),
  sections: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      questionCount: z.number().int().nonnegative(),
    }),
  ),
  demo: z.boolean(),
});
export type Exam = z.infer<typeof examSchema>;
