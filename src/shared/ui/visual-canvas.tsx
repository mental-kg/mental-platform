import { lazy, Suspense } from 'react';
import type { GraphSpec } from '../lib/math-visuals';
import type { GeometryFigureProps } from './geometry-figure';
const LazyGeometry = lazy(() => import('./geometry-figure'));
const LazyGraph = lazy(() => import('./interactive-graph'));
export function GeometryFigure(props: GeometryFigureProps) {
  return (
    <Suspense fallback={<p role="status">Загружаем чертёж…</p>}>
      <LazyGeometry {...props} />
    </Suspense>
  );
}
export function InteractiveGraph({ graph }: { graph: GraphSpec }) {
  return (
    <Suspense fallback={<p role="status">Загружаем график…</p>}>
      <LazyGraph graph={graph} />
    </Suspense>
  );
}
