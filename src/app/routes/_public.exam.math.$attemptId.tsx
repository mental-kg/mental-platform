import { preloadMath } from '@/shared/ui';
import { createFileRoute } from '@tanstack/react-router';
import { MathSessionPage } from '@/pages/session';
export const Route = createFileRoute('/_public/exam/math/$attemptId')({
  loader: preloadMath,
  component: MathSessionPage,
});
