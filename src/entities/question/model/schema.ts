import { z } from 'zod';
export const questionSchema = z.object({
  id: z.string(),
  section: z.string(),
  prompt: z.string(),
  options: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
});
export const questionsSchema = z.array(questionSchema);
export type Question = z.infer<typeof questionSchema>;
