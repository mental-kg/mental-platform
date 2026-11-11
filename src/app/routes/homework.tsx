import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PlatformHomePage } from '@/pages/platform-home';
import { StudyPlanPage } from '@/pages/study-plan';
import { env } from '@/shared/config';

export const Route = createFileRoute('/homework')({
  validateSearch: z.object({
    item: z.string().max(100).optional().catch(undefined),
    view: z.enum(['overview', 'path', 'list']).optional().catch(undefined),
    mission: z.string().max(100).optional().catch(undefined),
    subject: z.string().max(100).optional().catch(undefined),
  }),
  beforeLoad: async () => {
    if (import.meta.env.DEV && env.studyPlanPreview && !env.learningDemo) {
      const { startMocks } = await import('../mocks/browser');
      await startMocks();
    }
  },
  component: Page,
});

function Page() {
  const { item, view, mission, subject } = Route.useSearch();
  if (env.studyPlanPreview && !env.learningDemo)
    return (
      <StudyPlanPage
        {...(view ? { view } : {})}
        {...(mission ? { mission } : {})}
        {...(subject ? { subject } : {})}
        {...(item ? { selectedId: item } : {})}
      />
    );
  return (
    <PlatformHomePage
      view="homework"
      {...(item ? { initialItemId: item } : {})}
    />
  );
}
