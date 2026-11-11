import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { MathExpression } from './math-expression';
import './math-explanation.css';

export interface MathExplanationContent {
  title: string;
  introduction: ReactNode;
  steps: readonly { text: string; formula: string }[];
  conclusion?: string;
}
export interface MathExplanationProps extends MathExplanationContent {
  illustration?: ReactNode;
  mode?: 'practice' | 'theory' | 'exam';
}
/** Presentation only. Supply a separate worked example, never the current answer. */
export function MathExplanation({
  title,
  introduction,
  steps,
  conclusion,
  illustration,
  mode = 'practice',
}: MathExplanationProps) {
  const [open, setOpen] = useState(mode === 'theory');
  const id = useId();
  if (mode === 'exam' || !steps.length) return null;
  return (
    <div className="math-explanation" data-open={open}>
      <button
        type="button"
        className="math-explanation__toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
        }}
      >
        Как решить такую задачу? <ChevronDown size={17} aria-hidden="true" />
      </button>
      <div
        id={id}
        className="math-explanation__reveal"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="math-explanation__clip">
          <section
            className="math-explanation__body"
            aria-labelledby={`${id}-title`}
          >
            <h3 id={`${id}-title`}>{title}</h3>
            <div className="math-explanation__intro">{introduction}</div>
            {illustration}
            <ol className="math-explanation__steps">
              {steps.map((step, index) => (
                <li key={step.formula}>
                  <p>
                    <span>Шаг {index + 1}.</span> {step.text}
                  </p>
                  <MathExpression value={step.formula} format="latex" />
                </li>
              ))}
            </ol>
            {conclusion && (
              <p className="math-explanation__conclusion">{conclusion}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
