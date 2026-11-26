import { createFileRoute, redirect } from '@tanstack/react-router';
import { subjectSchema } from '@/entities/learning-path';
import { LearningLibraryPage } from '@/pages/learning-library';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/library/$subject')({
  head: () => pageHead('Библиотека', { noindex: true }),
  beforeLoad: ({ params }) =>
    subjectSchema.safeParse(params.subject).success
      ? undefined
      : redirect({ to: '/library', replace: true }),
  component: Page,
});

function Page() {
  return (
    <LearningLibraryPage
      subject={subjectSchema.parse(Route.useParams().subject)}
    />
  );
}
