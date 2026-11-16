import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { StudyPlanPage } from '@/pages/study-plan';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/homework')({
  head: () => pageHead('Мой план', { noindex: true }),
  validateSearch: z.object({
    first: z.coerce.number().int().min(1).max(1).optional().catch(undefined),
    item: z.string().max(100).optional().catch(undefined),
    view: z.enum(['overview', 'path', 'list']).optional().catch(undefined),
    mission: z.string().max(100).optional().catch(undefined),
    subject: z.string().max(100).optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { first, item, view, mission, subject } = Route.useSearch();
  return (
    <StudyPlanPage
      firstVisit={first === 1}
      {...(view ? { view } : first === 1 ? { view: 'path' } : {})}
      {...(mission ? { mission } : first === 1 ? { mission: 'all' } : {})}
      {...(subject ? { subject } : {})}
      {...(item ? { selectedId: item } : {})}
    />
  );
}
