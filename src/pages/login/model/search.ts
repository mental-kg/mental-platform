import { z } from 'zod';

export const loginSearch = z.object({
  redirect: z.string().optional().catch(undefined),
  method: z.enum(['phone', 'email']).optional().catch(undefined),
  contact: z.string().max(320).optional().catch(undefined),
});
