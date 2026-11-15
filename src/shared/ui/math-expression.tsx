import { MathText } from './math-text';
export { preloadMath } from './math-renderer';

/** Compatibility API; all math text uses the same rendering rules. */
export function MathExpression({
  value,
  format,
  displayMode = false,
}: {
  value: string;
  format: 'plain' | 'latex';
  displayMode?: boolean;
}) {
  return <MathText text={value} format={format} displayMode={displayMode} />;
}
