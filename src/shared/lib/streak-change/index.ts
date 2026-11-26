import { z } from 'zod';

export const streakChangeSchema = z.strictObject({
  before: z.number().int().nonnegative(),
  after: z.number().int().nonnegative(),
  extendedToday: z.boolean(),
  date: z.iso.date(),
});

export type StreakChange = z.infer<typeof streakChangeSchema>;
