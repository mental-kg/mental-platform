import type { ReactNode } from 'react';
import { CircleCheck, CircleX } from 'lucide-react';
import './answer-feedback.css';

export function AnswerFeedback({
  correct,
  description,
}: {
  correct: boolean;
  description: ReactNode;
}) {
  return (
    <div
      className="answer-feedback"
      data-result={correct ? 'correct' : 'incorrect'}
    >
      <span className="answer-feedback__badge">
        {correct ? <CircleCheck size={22} /> : <CircleX size={22} />}
        {correct ? 'Верно!' : 'Не совсем'}
      </span>
      <div className="answer-feedback__description">{description}</div>
    </div>
  );
}
