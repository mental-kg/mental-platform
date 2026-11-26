import { createFileRoute } from '@tanstack/react-router';
import { LearningDiagnosticPage } from '@/pages/learning-diagnostic';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/path/diagnostic')({
  head: () => pageHead('Диагностика', { noindex: true }),
  component: LearningDiagnosticPage,
});
