import { z } from 'zod';
export const savedKindSchema = z.enum([
  'bank_item',
  'exam_question',
  'plan_task',
  'plan_question',
  'lesson',
]);
export const savedIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/);
export const savedItemSchema = z.object({
  kind: savedKindSchema,
  id: savedIdSchema,
  saved_at: z.iso.datetime({ offset: true }),
  title: z.string().nullable(),
  subject: z.string().nullable(),
  section: z.string().nullable(),
  parent_id: z.string().nullable(),
  available: z.boolean(),
});
export const savedPageSchema = z.object({
  items: z.array(savedItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
  used: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
});
export type SavedKind = z.infer<typeof savedKindSchema>;
export type SavedItem = z.infer<typeof savedItemSchema>;
