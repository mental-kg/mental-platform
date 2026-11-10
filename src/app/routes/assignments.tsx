import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PlatformHomePage } from '@/pages/platform-home';

export const Route = createFileRoute('/assignments')({
  validateSearch: z.object({
    section: z.string().max(100).optional().catch(undefined),
    item: z.string().max(100).optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { item, section } = Route.useSearch();
  return (
    <PlatformHomePage
      view="assignments"
      {...(section ? { section } : {})}
      {...(item ? { initialItemId: item } : {})}
    />
  );
}
