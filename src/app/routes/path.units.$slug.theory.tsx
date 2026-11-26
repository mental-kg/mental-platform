import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { LearningTheoryPage } from '@/pages/learning-theory';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/path/units/$slug/theory')({
  head: () => pageHead('Теория', { noindex: true }),
  validateSearch: z.object({
    mode: z.literal('read').optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { slug } = Route.useParams();
  return (
    <LearningTheoryPage
      key={slug}
      slug={slug}
      readOnly={Route.useSearch().mode === 'read'}
    />
  );
}
