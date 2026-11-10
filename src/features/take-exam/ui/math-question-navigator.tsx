import { Check, Flag, LockKeyhole } from 'lucide-react';
import type { ComparisonQuestion } from '@/entities/question';
import type { Answers } from '@/entities/exam-attempt';
import { Progress } from '@/shared/ui';
export function MathQuestionNavigator({
  questions,
  answers,
  flags,
  currentIndex,
  onNavigate,
}: {
  questions: ComparisonQuestion[];
  answers: Answers;
  flags: Record<string, boolean>;
  currentIndex: number;
  onNavigate: (index: number) => void;
}) {
  const answered = questions.filter((q) => answers[q.id]).length;
  return (
    <nav className="math-question-nav" aria-label="Навигация по заданиям">
      <div className="math-nav-summary">
        <h2>Ваш прогресс</h2>
        <strong>{answered} / 30</strong>
      </div>
      <Progress
        label="Прогресс математического пробника"
        value={answered}
        max={30}
      />
      <p className="muted-text">Осталось без ответа: {30 - answered}</p>
      <div className="math-question-grid">
        {questions.map((q, index) => {
          const answer = answers[q.id];
          const locked = (answer?.sequence ?? 0) >= 2;
          return (
            <button
              key={q.id}
              type="button"
              className={`math-question-cell ${answer ? 'is-answered' : ''}`}
              aria-current={index === currentIndex ? 'step' : undefined}
              aria-label={`Задание ${String(index + 1)}, ${answer ? 'отвечено' : 'без ответа'}${flags[q.id] ? ', отмечено' : ''}${locked ? ', ответ зафиксирован' : ''}`}
              onClick={() => {
                onNavigate(index);
              }}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>
              {flags[q.id] ? (
                <Flag size={10} aria-hidden="true" />
              ) : locked ? (
                <LockKeyhole size={10} aria-hidden="true" />
              ) : answer ? (
                <Check size={10} aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="math-nav-legend">
        <span>
          <Check size={14} aria-hidden="true" />
          Отвечено
        </span>
        <span>
          <Flag size={14} aria-hidden="true" />
          Вернуться
        </span>
        <span>
          <LockKeyhole size={14} aria-hidden="true" />
          Зафиксирован
        </span>
        <span>Контур — текущий вопрос</span>
      </div>
    </nav>
  );
}
