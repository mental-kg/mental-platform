import { createFileRoute } from '@tanstack/react-router';
import { DiagnosticAccountPage } from '@/pages/diagnostic';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/probniki')({
  head: () => pageHead('Пробные тесты', { noindex: true }),
  component: DiagnosticAccountPage,
});
