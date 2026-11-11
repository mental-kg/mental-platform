import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PlatformHomePage } from '@/pages/platform-home';

export const Route = createFileRoute('/practice')({
  validateSearch: z.object({
    item: z.string().max(100).optional().catch(undefined),
    attempt: z.uuid().optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { item, attempt } = Route.useSearch();
  return (
    <PlatformHomePage
      view="practice"
      {...(item ? { initialItemId: item } : {})}
      {...(attempt ? { attemptId: attempt } : {})}
    />
  );
}
