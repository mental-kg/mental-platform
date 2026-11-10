import type { Question } from '@/entities/question';
import type { Answers } from '@/entities/exam-attempt';
import { ConfirmDialog, Progress } from '@/shared/ui';
interface Props {
  questions: Question[];
  answers: Answers;
  currentIndex: number;
  onNavigate: (index: number) => void;
  finishing: boolean;
  onFinish: () => void;
}
export function QuestionNavigator({
  questions,
  answers,
  currentIndex,
  onNavigate,
  finishing,
  onFinish,
}: Props) {
  const answered = questions.filter((item) => answers[item.id]).length;
  return (
    <aside className="exam-sidebar" aria-label="Навигация по вопросам">
      <h2>Ваш прогресс</h2>
      <p className="progress-copy">
        <strong>{answered}</strong> из {questions.length} отвечено
      </p>
      <Progress
        value={answered}
        max={questions.length}
        label="Прогресс экзамена"
      />
      <div className="question-grid">
        {questions.map((item, index) => (
          <button
            key={item.id}
            className={`question-cell ${answers[item.id] ? 'is-answered' : ''}`}
            aria-label={`Вопрос ${String(index + 1)}${answers[item.id] ? ', отвечен' : ', без ответа'}`}
            aria-current={index === currentIndex ? 'step' : undefined}
            onClick={() => {
              onNavigate(index);
            }}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <div className="legend">
        <span>
          <i className="legend-dot answered" />
          Есть ответ
        </span>
        <span>
          <i className="legend-dot" />
          Без ответа
        </span>
      </div>
      <p className="sidebar-note">
        Можно пропускать вопросы и возвращаться к ним до завершения.
      </p>
      <ConfirmDialog
        disabled={finishing}
        trigger="Завершить экзамен"
        title="Завершить попытку?"
        description={`Без ответа: ${String(questions.length - answered)}. После завершения изменить ответы нельзя.`}
        confirmLabel="Получить результат"
        cancelLabel="Продолжить экзамен"
        onConfirm={onFinish}
      />
      {finishing && (
        <p role="status" className="muted-text">
          Завершаем попытку…
        </p>
      )}
    </aside>
  );
}
