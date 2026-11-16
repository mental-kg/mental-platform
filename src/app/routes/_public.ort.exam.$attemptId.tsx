import { preloadMath } from '@/shared/ui';
import { createFileRoute } from '@tanstack/react-router';
import { DiagnosticExamPage } from '@/pages/diagnostic';
import { pageHead } from '../lib/page-head';
export const Route = createFileRoute('/_public/ort/exam/$attemptId')({
  head: () => pageHead('Пробный ОРТ онлайн', { noindex: true }),
  loader: preloadMath,
  component: Exam,
});
function Exam() {
  const { attemptId } = Route.useParams();
  return <DiagnosticExamPage key={attemptId} attemptId={attemptId} />;
}
