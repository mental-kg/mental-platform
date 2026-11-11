import { createFileRoute } from '@tanstack/react-router';
import { CourseLearningPage } from '@/pages/course-learning';
import { env } from '@/shared/config';
import { z } from 'zod';
export const Route = createFileRoute('/courses/lesson-preview')({
  validateSearch: z.object({
    entry: z.enum(['lesson', 'theory']).optional().catch(undefined),
  }),
  beforeLoad: async () => {
    if (import.meta.env.DEV && env.coursePreview) {
      const { startMocks } = await import('../mocks/browser');
      await startMocks();
    }
  },
  component: LessonRoute,
});

function LessonRoute() {
  const { entry } = Route.useSearch();
  return <CourseLearningPage {...(entry ? { entry } : {})} />;
}
