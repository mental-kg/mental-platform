import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PlatformHomePage } from '@/pages/platform-home';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/practice')({
  head: () => pageHead('Практика', { noindex: true }),
  validateSearch: z.object({
    attempt: z.uuid().optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { attempt } = Route.useSearch();
  return (
    <PlatformHomePage
      view="practice"
      {...(attempt ? { attemptId: attempt } : {})}
    />
  );
}
