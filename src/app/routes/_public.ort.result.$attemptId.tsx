import { preloadMath } from '@/shared/ui';
import { createFileRoute } from '@tanstack/react-router';
import { DiagnosticResultPage } from '@/pages/diagnostic';
export const Route = createFileRoute('/_public/ort/result/$attemptId')({
  loader: preloadMath,
  component: Result,
});
function Result() {
  const { attemptId } = Route.useParams();
  return <DiagnosticResultPage attemptId={attemptId} />;
}
