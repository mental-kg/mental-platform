import { preloadMath } from '@/shared/ui';
import { createFileRoute } from '@tanstack/react-router';
import { DiagnosticResultPage } from '@/pages/diagnostic';
import { pageHead } from '../lib/page-head';
export const Route = createFileRoute('/_public/ort/result/$attemptId')({
  head: () => pageHead('Результат пробника', { noindex: true }),
  loader: preloadMath,
  component: Result,
});
function Result() {
  const { attemptId } = Route.useParams();
  return <DiagnosticResultPage attemptId={attemptId} />;
}
