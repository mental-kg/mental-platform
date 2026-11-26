import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { LearningPathPage } from '@/pages/learning-path';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/path/')({
  head: () => pageHead('Мой путь', { noindex: true }),
  validateSearch: z.object({
    subject: z.string().max(64).optional().catch(undefined),
    unit: z.string().max(64).optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { subject, unit } = Route.useSearch();
  return (
    <LearningPathPage
      {...(subject != null ? { subject } : {})}
      {...(unit != null ? { unit } : {})}
    />
  );
}
