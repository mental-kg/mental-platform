import { Component, lazy, memo, Suspense, type ReactNode } from 'react';

const loadFormula = () => import('./math-formula');
const MathFormula = lazy(loadFormula);

/** Math route loaders preload the engine. Plain text never downloads KaTeX. */
export async function preloadMath() {
  const module = await loadFormula();
  await module.prepareMathFonts();
}

class MathLoadBoundary extends Component<
  { children: ReactNode; value: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <span className="math-error">
        Не удалось загрузить формулу. Обновите страницу.{' '}
        <code>{this.props.value}</code>
      </span>
    ) : (
      this.props.children
    );
  }
}

/** Raw input is text; only KaTeX-generated markup enters the DOM. */
export const MathExpression = memo(function MathExpression({
  value,
  format,
  displayMode = false,
}: {
  value: string;
  format: 'plain' | 'latex';
  displayMode?: boolean;
}) {
  if (format === 'plain') return <span>{value}</span>;
  return (
    <MathLoadBoundary value={value}>
      <Suspense
        fallback={
          <span
            className={
              displayMode ? 'math-loading math-loading-display' : 'math-loading'
            }
            role="status"
            aria-label="Загружаем формулу"
          >
            <span aria-hidden="true">···</span>
          </span>
        }
      >
        <MathFormula value={value} displayMode={displayMode} />
      </Suspense>
    </MathLoadBoundary>
  );
});
