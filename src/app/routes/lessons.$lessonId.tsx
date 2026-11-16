import { createFileRoute } from '@tanstack/react-router';
import { CourseLearningPage } from '@/pages/course-learning';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/lessons/$lessonId')({
  head: () => pageHead('Занятие', { noindex: true }),
  component: Page,
});

function Page() {
  const { lessonId } = Route.useParams();
  return <CourseLearningPage key={lessonId} lessonId={lessonId} />;
}
