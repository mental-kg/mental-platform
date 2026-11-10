import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { Button } from '@/shared/ui';
import { mathSolutions, type SolutionStep } from '../data/math-solutions';
import type { Question } from '../model/exam';
import { MathExplanation, MathText } from './question-content';
import { AnimatedEquation } from './animated-equation';

function ExplanationText({ children }: { children: ReactNode }) {
  const element = useRef<HTMLParagraphElement>(null);
  const [ready, setReady] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );
  useEffect(() => {
    if (!element.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(element.current);
    return () => {
      observer.disconnect();
    };
  }, []);
  return (
    <p ref={element} className="explanation-text" data-ready={ready}>
      {children}
    </p>
  );
}

function SolutionSteps({ steps }: { steps: readonly SolutionStep[] }) {
  const [visible, setVisible] = useState(1);
  const [restart, setRestart] = useState(0);
  const listId = useId();
  const complete = visible === steps.length;
  return (
    <div className="solution-steps">
      <div className="solution-steps-heading">
        <strong>Объяснение по шагам</strong>
        <span role="status" aria-live="polite" aria-atomic="true">
          {visible} из {steps.length} шагов
        </span>
      </div>
      <ol key={restart} id={listId} className="solution-step-list">
        {steps.slice(0, visible).map(([title, explanation, formula], index) => (
          <li key={title} className="solution-step">
            <span className="solution-step-number" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <h3>{title}</h3>
              <ExplanationText>
                <MathText value={explanation} />
              </ExplanationText>
              {formula && <AnimatedEquation formula={formula} />}
            </div>
          </li>
        ))}
      </ol>
      <div className="solution-step-actions">
        <Button
          disabled={complete}
          aria-controls={listId}
          onClick={() => {
            setVisible((current) => Math.min(current + 1, steps.length));
          }}
        >
          {complete ? 'Все шаги открыты' : 'Следующий шаг'}
          {!complete && <ArrowRight size={16} aria-hidden="true" />}
        </Button>
        {!complete && (
          <Button
            variant="ghost"
            onClick={() => {
              setVisible(steps.length);
            }}
          >
            Показать всё решение
          </Button>
        )}
        {visible > 1 && (
          <Button
            variant="ghost"
            onClick={() => {
              setVisible(1);
              setRestart((current) => current + 1);
            }}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Сначала
          </Button>
        )}
      </div>
    </div>
  );
}

export function QuestionExplanation({ question }: { question: Question }) {
  const steps = mathSolutions[question.id];
  return (
    <div className="report-explanation">
      {steps ? (
        <SolutionSteps key={question.id} steps={steps} />
      ) : (
        <>
          <strong>Объяснение</strong>
          <ExplanationText key={question.id}>
            {question.explanation ? (
              <MathExplanation value={question.explanation} />
            ) : (
              'Для этого задания объяснение пока не добавлено.'
            )}
          </ExplanationText>
        </>
      )}
    </div>
  );
}
