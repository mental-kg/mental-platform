import { renderMath } from '../lib/math';
import 'katex/dist/katex.min.css';

/** Load common local faces before displaying a math route. */
export async function prepareMathFonts() {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  await Promise.allSettled([
    document.fonts.load('16px KaTeX_Main'),
    document.fonts.load('italic 16px KaTeX_Math'),
    document.fonts.load('16px KaTeX_Size1'),
    document.fonts.load('16px KaTeX_Size2'),
  ]);
}

export default function MathFormula({
  value,
  displayMode,
}: {
  value: string;
  displayMode: boolean;
}) {
  const markup = renderMath(value, displayMode);
  if (markup === null)
    return (
      <span className="math-error">
        Не удалось отобразить формулу. <code>{value}</code>
      </span>
    );
  return (
    <span
      key={`${displayMode ? 'block' : 'inline'}:${value}`}
      className={
        displayMode ? 'math-expression math-display' : 'math-expression'
      }
      tabIndex={displayMode ? 0 : undefined}
      role={displayMode ? 'region' : undefined}
      aria-label={displayMode ? 'Математическая формула' : undefined}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
