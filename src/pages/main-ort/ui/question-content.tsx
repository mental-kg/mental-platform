import { MathExpression } from '@/shared/ui';
import type { Question, ReadingPassage } from '../model/exam';

const explanationFormula =
  /(?:[a-zπ√\d(−][a-zπ√\d()+−×/=<>≥≤²³⁴⁵⁷!%,.\s]*[=<>≥≤×²³⁴⁵⁷√!][a-zπ√\d()+−×/=<>≥≤²³⁴⁵⁷!%,.\s]*|[a-zπ√\d(−][a-zπ√\d()+−×/%,.\s]*\/[a-zπ√\d()+−×/%,.\s]*)/gi;

export function formatExplanationMath(value: string) {
  const parts: Array<{ value: string; math: boolean }> = [];
  let cursor = 0;
  for (const match of value.matchAll(explanationFormula)) {
    const start = match.index;
    const raw = match[0];
    const formula = raw.trimEnd().replace(/[.,]$/, '');
    if (start > cursor)
      parts.push({ value: value.slice(cursor, start), math: false });
    if (formula) {
      parts.push({
        value: formula
          .replace(/√\(([^()]*)\)/g, '\\sqrt{$1}')
          .replace(/√(\d+)/g, '\\sqrt{$1}')
          .replace(/([²³⁴⁵⁷])/g, (power) => {
            const digits: Record<string, string> = {
              '²': '2',
              '³': '3',
              '⁴': '4',
              '⁵': '5',
              '⁷': '7',
            };
            return `^{${digits[power] ?? power}}`;
          })
          .replace(/π/g, '\\pi ')
          .replace(/×/g, '\\times ')
          .replace(/−/g, '-')
          .replace(/≥/g, '\\ge ')
          .replace(/≤/g, '\\le ')
          .replace(/%/g, '\\%')
          .replace(/(\d),(\d)/g, '$1{,}$2'),
        math: true,
      });
    }
    cursor = start + formula.length;
  }
  if (cursor < value.length)
    parts.push({ value: value.slice(cursor), math: false });
  return parts;
}

export function MathExplanation({ value }: { value: string }) {
  return (
    <>
      {formatExplanationMath(value).map((part, index) =>
        part.math ? (
          <MathExpression key={index} value={part.value} format="latex" />
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
    </>
  );
}
export function MathText({ value }: { value: string }) {
  return (
    <>
      {value
        .split(/(\$\$[\s\S]*?\$\$|\$[^$]+\$|\*\*[^*]+\*\*)/g)
        .map((part, i) =>
          part.startsWith('$') ? (
            <MathExpression
              key={i}
              value={part.replace(/^\$\$?|\$\$?$/g, '')}
              format="latex"
              displayMode={part.startsWith('$$')}
            />
          ) : part.startsWith('**') ? (
            <strong key={i}>{part.slice(2, -2)}</strong>
          ) : (
            <span key={i}>
              {part
                .split(/([−-]?\d+(?:[.,]\d+)?(?:[%°²³])?)/g)
                .map((token, n) =>
                  /^[−-]?\d/.test(token) ? (
                    <MathExpression
                      key={n}
                      value={token
                        .replace(/−/g, '-')
                        .replace(/,/g, '{,}')
                        .replace(/%/g, '\\%')
                        .replace(/°/g, '^\\circ')
                        .replace(/²/g, '^{2}')
                        .replace(/³/g, '^{3}')}
                      format="latex"
                    />
                  ) : (
                    <span key={n}>{token}</span>
                  ),
                )}
            </span>
          ),
        )}
    </>
  );
}
export function QuestionContent({ question: q }: { question: Question }) {
  return (
    <div className="ort-question-content">
      <p>
        <MathText value={q.stem} />
      </p>
      {q.condition && (
        <p>
          <MathText value={q.condition} />
        </p>
      )}
      {q.type === 'quantitative_comparison' && (
        <div className="ort-comparison">
          {[q.columnA, q.columnB].map((value, i) => (
            <div key={i}>
              <span>Колонка {i === 0 ? 'А' : 'Б'}</span>
              <div>
                <MathText value={value ?? ''} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export function ReadingText({ passage }: { passage: ReadingPassage }) {
  const blocks =
    passage.kind === 'standalone' ? [passage] : [passage.textA, passage.textB];
  return (
    <article className="ort-reading-text">
      <h2>{passage.title}</h2>
      {blocks.map((block, i) => (
        <section key={i}>
          {passage.kind === 'paired_views' && (
            <h3>
              Текст {i === 0 ? 'А' : 'Б'} · {block.title}
            </h3>
          )}
          {block.paragraphs.map((p, n) => (
            <p key={n}>
              <MathText value={p} />
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
