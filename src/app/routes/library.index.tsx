import { createFileRoute } from '@tanstack/react-router';
import { LearningLibraryPage } from '@/pages/learning-library';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/library/')({
  head: () => pageHead('Библиотека', { noindex: true }),
  component: () => <LearningLibraryPage subject="math" />,
});
