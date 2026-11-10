import { preloadMath } from '@/shared/ui';
import { createFileRoute } from '@tanstack/react-router';
import { MathResultPage } from '@/pages/result';
export const Route = createFileRoute('/_public/exam/math/$attemptId_/result')({
  loader: preloadMath,
  component: MathResultPage,
});
