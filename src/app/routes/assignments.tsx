import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PlatformHomePage } from '@/pages/platform-home';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/assignments')({
  head: () => pageHead('Курсы', { noindex: true }),
  validateSearch: z.object({
    course: z.string().max(100).optional().catch(undefined),
    section: z.string().max(100).optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { course, section } = Route.useSearch();
  return (
    <PlatformHomePage
      view="assignments"
      {...(course ? { course } : {})}
      {...(section ? { section } : {})}
    />
  );
}
