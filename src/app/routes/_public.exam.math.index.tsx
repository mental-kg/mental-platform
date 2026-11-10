import { preloadMath } from '@/shared/ui';
import { createFileRoute } from '@tanstack/react-router';
import { MathIntroPage } from '@/pages/intro';
export const Route = createFileRoute('/_public/exam/math/')({
  loader: preloadMath,
  component: MathIntroPage,
});
