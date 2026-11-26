import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';

export const Route = createFileRoute('/homework')({
  validateSearch: z.object({
    subject: z.string().max(64).optional().catch(undefined),
  }),
  beforeLoad: ({ search }) => {
    return redirect({
      to: '/path',
      search: search.subject != null ? { subject: search.subject } : {},
      statusCode: 308,
      replace: true,
    });
  },
});
