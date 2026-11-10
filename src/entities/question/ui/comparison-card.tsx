import { MathExpression } from '@/shared/ui';
import type { ComparisonQuestion } from '../model/comparison';

export function ComparisonCard({ question }: { question: ComparisonQuestion }) {
  return (
    <div className="comparison-content">
      {question.context && (
        <div className="comparison-context">
          <MathExpression {...question.context} />
        </div>
      )}
      {question.diagram && (
        <figure className="comparison-diagram">
          <svg
            viewBox="0 0 280 180"
            role="img"
            aria-label={`Прямоугольный треугольник: катеты ${String(question.diagram.legs[0])} и ${String(question.diagram.legs[1])}, гипотенуза ${question.diagram.showHypotenuse}. Рисунок схематичный.`}
          >
            <path d="M50 20V145H230Z" className="triangle-line" />
            <path d="M50 130H65V145" className="triangle-line" />
            <text x="28" y="86">
              {question.diagram.legs[0]}
            </text>
            <text x="135" y="170">
              {question.diagram.legs[1]}
            </text>
            <text x="152" y="72">
              {question.diagram.showHypotenuse}
            </text>
          </svg>
          <figcaption>
            Рисунок схематичный. Используйте данные условия.
          </figcaption>
        </figure>
      )}
      <div className="comparison-columns">
        {(['A', 'B'] as const).map((column) => (
          <section
            key={column}
            className="comparison-column"
            aria-label={`Колонка ${column === 'A' ? 'А' : 'Б'}`}
          >
            <h3>Колонка {column === 'A' ? 'А' : 'Б'}</h3>
            <div
              className="comparison-value"
              tabIndex={0}
              role="region"
              aria-label={`Выражение в колонке ${column === 'A' ? 'А' : 'Б'}`}
            >
              <MathExpression
                {...(column === 'A' ? question.columnA : question.columnB)}
              />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
