import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PlatformHomePage } from '@/pages/platform-home';

export const Route = createFileRoute('/practice')({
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
