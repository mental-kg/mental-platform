import { createFileRoute } from '@tanstack/react-router';
import { LearningMistakesPage } from '@/pages/learning-mistakes';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/mistakes')({
  head: () => pageHead('Мои ошибки', { noindex: true }),
  component: LearningMistakesPage,
});
