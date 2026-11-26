import { createFileRoute } from '@tanstack/react-router';
import { LearningSessionPage } from '@/pages/learning-session';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/learn/$sessionId')({
  head: () => pageHead('Занятие', { noindex: true }),
  component: Page,
});

function Page() {
  const { sessionId } = Route.useParams();
  return <LearningSessionPage key={sessionId} id={sessionId} />;
}
