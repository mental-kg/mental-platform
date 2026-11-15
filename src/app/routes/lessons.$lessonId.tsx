import { createFileRoute } from '@tanstack/react-router';
import { CourseLearningPage } from '@/pages/course-learning';

export const Route = createFileRoute('/lessons/$lessonId')({
  component: Page,
});

function Page() {
  const { lessonId } = Route.useParams();
  return <CourseLearningPage key={lessonId} lessonId={lessonId} />;
}
