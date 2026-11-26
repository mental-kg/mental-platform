import { lazy, Suspense, useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LearnPassage, LearnQuestion } from '@/entities/learning-path';
import { LoadingState, MathText } from '@/shared/ui';
import './learn-material.css';

const BankFigure = lazy(() => import('./bank-figure'));

export function QuestionContent({
  question,
  actions,
}: {
  question: LearnQuestion;
  actions?: ReactNode;
}) {
  const title = (
    <h2
      className="learn-question-title lesson-question__title question-text"
      tabIndex={-1}
      aria-label={question.stem}
    >
      <MathText text={question.stem} />
    </h2>
  );
  return (
    <>
      {actions ? (
        <div className="lesson-question__heading">
          {title}
          <div className="lesson-question__tools">{actions}</div>
        </div>
      ) : (
        title
      )}
      {question.columnA != null && question.columnB != null && (
        <dl className="learn-comparison">
          <div>
            <dt>Колонка А</dt>
            <dd>
              <MathText text={question.columnA} />
            </dd>
          </div>
          <div>
            <dt>Колонка Б</dt>
            <dd>
              <MathText text={question.columnB} />
            </dd>
          </div>
        </dl>
      )}
      {question.figure && (
        <Suspense fallback={<LoadingState text="Загружаем рисунок…" />}>
          <BankFigure figure={question.figure} />
        </Suspense>
      )}
    </>
  );
}

export function LearnPassageView({ passage }: { passage: LearnPassage }) {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<'a' | 'b'>('a');
  const id = useId();
  const pair = passage.kind === 'paired_views';
  const text = pair ? (side === 'a' ? passage.textA : passage.textB) : passage;
  return (
    <aside className="learn-passage" aria-label="Текст к заданию">
      <button
        type="button"
        className="learn-passage__toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
        }}
      >
        Текст <ChevronDown size={18} aria-hidden="true" />
      </button>
      <div
        id={id}
        className="learn-passage__body"
        data-collapsed={!open}
        tabIndex={0}
      >
        {pair && (
          <div
            className="learn-passage__choices"
            role="group"
            aria-label="Выбор текста"
          >
            <button
              type="button"
              aria-pressed={side === 'a'}
              onClick={() => {
                setSide('a');
              }}
            >
              Текст 1
            </button>
            <button
              type="button"
              aria-pressed={side === 'b'}
              onClick={() => {
                setSide('b');
              }}
            >
              Текст 2
            </button>
          </div>
        )}
        <h2>{text?.title ?? passage.title}</h2>
        <ol>
          {text?.paragraphs?.map((paragraph, index) => (
            <li key={index}>
              <MathText text={paragraph} />
            </li>
          ))}
        </ol>
        {passage.attribution && (
          <p className="learn-passage__attribution">{passage.attribution}</p>
        )}
      </div>
    </aside>
  );
}
