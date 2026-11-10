import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PlatformHomePage } from '@/pages/platform-home';

export const Route = createFileRoute('/homework')({
  validateSearch: z.object({
    item: z.string().max(100).optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { item } = Route.useSearch();
  return (
    <PlatformHomePage
      view="homework"
      {...(item ? { initialItemId: item } : {})}
    />
  );
}
