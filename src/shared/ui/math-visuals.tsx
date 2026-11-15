import { lazy, Suspense } from 'react';
import type { Figure, GraphSpec } from '../lib/math-visuals';
import { GeometryFigure, InteractiveGraph } from './visual-canvas';
export { GeometryFigure, InteractiveGraph } from './visual-canvas';
import type { StepExplanationProps } from './step-explanation';

const LazyExplanation = lazy(() => import('./step-explanation'));
export function StepExplanation(props: StepExplanationProps) {
  return (
    <Suspense fallback={<p role="status">Загружаем разбор…</p>}>
      <LazyExplanation {...props} />
    </Suspense>
  );
}
export function QuestionVisuals({
  figure,
  graph,
}: {
  figure?: Figure | undefined;
  graph?: GraphSpec | undefined;
}) {
  return (
    <>
      {figure && <GeometryFigure figure={figure} />}
      {graph && <InteractiveGraph graph={graph} />}
    </>
  );
}
