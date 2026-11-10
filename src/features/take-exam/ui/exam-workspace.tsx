import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { QuestionCard, type Question } from '@/entities/question';
import type { TimedAttempt } from '@/entities/exam-attempt';
import { Alert, Button, ErrorState, LoadingState, Progress } from '@/shared/ui';
import { useExamController } from '../model/use-exam-controller';
import { SaveIndicator } from './save-indicator';
import { ExamTimer } from './exam-timer';
import { QuestionNavigator } from './question-navigator';
import type { ExamController } from '../model/controller';
function ActiveWorkspace({
  controller,
  attempt,
  questions,
  onFinished,
}: {
  controller: ExamController;
  attempt: TimedAttempt;
  questions: Question[];
  onFinished: () => void;
}) {
  const journal = useStore(controller.store, (state) => state.journal);
  const finishing = useStore(controller.store, (state) => state.finishing);
  const error = useStore(controller.store, (state) => state.error);
  const [expired, setExpired] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const currentIndex = Math.min(
    journal.currentIndex,
    Math.max(0, questions.length - 1),
  );
  const question = questions[currentIndex];
  const finish = () => {
    void controller
      .finish(expired)
      .then(onFinished)
      .catch(() => undefined);
  };
  const expire = () => {
    setExpired(true);
  };
  useEffect(() => {
    if (expired)
      void controller
        .finish(true)
        .then(onFinished)
        .catch(() => undefined);
  }, [expired, controller, onFinished]);
  function navigate(index: number) {
    controller.navigate(index);
    heading.current?.focus();
  }
  if (!question)
    return (
      <ErrorState error="В этом экзамене пока нет вопросов. Вернитесь позже." />
    );
  return (
    <>
      <div className="session-topbar">
        <div>
          <h1>Ваше время сосредоточиться</h1>
        </div>
        <ExamTimer attempt={attempt} onExpire={expire} />
      </div>
      <Progress
        label="Прогресс попытки"
        value={Object.keys(journal.answers).length}
        max={questions.length}
      />
      <div className="exam-layout">
        <section className="exam-paper" aria-label="Задание">
          <div className="question-meta">
            <span>{question.section}</span>
            <SaveIndicator controller={controller} />
          </div>
          <h2 ref={heading} tabIndex={-1} className="question-number">
            Вопрос {currentIndex + 1} <span>из {questions.length}</span>
          </h2>
          <QuestionCard
            key={question.id}
            question={question}
            selected={journal.answers[question.id]?.optionId}
            disabled={finishing || expired}
            onSelect={(id) => {
              controller.choose(question.id, id);
            }}
          />
          <div className="question-navigation">
            <Button
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => {
                navigate(currentIndex - 1);
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Назад
            </Button>
            <Button
              disabled={currentIndex === questions.length - 1}
              onClick={() => {
                navigate(currentIndex + 1);
              }}
            >
              Следующий
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
          {expired && (
            <Alert variant="warning" title="Время истекло" className="mt-5">
              Отправленные до дедлайна ответы будут учтены. Для получения
              результата необходимо соединение.
            </Alert>
          )}
          {error && (
            <Alert
              variant="error"
              title="Не удалось сохранить ответы"
              className="mt-5"
            >
              <p>{error}</p>
              <div className="ui-alert-actions">
                <Button
                  variant="outline"
                  onClick={() => {
                    void controller.retry();
                  }}
                >
                  Повторить сохранение
                </Button>
                {expired && (
                  <Button onClick={finish} disabled={finishing}>
                    Получить результат
                  </Button>
                )}
              </div>
            </Alert>
          )}
        </section>
        <QuestionNavigator
          questions={questions}
          answers={journal.answers}
          currentIndex={currentIndex}
          onNavigate={navigate}
          finishing={finishing}
          onFinish={finish}
        />
      </div>
    </>
  );
}
export function ExamWorkspace({
  attempt,
  questions,
  onFinished,
}: {
  attempt: TimedAttempt;
  questions: Question[];
  onFinished: () => void;
}) {
  // Keep the editing controller stable during server clock refreshes.
  const [initialAttempt] = useState(attempt);
  const state = useExamController(initialAttempt);
  if (state.kind === 'loading')
    return <LoadingState text="Восстанавливаем сохранённые ответы…" />;
  if (state.kind === 'error')
    return (
      <ErrorState
        error={state.message}
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  return (
    <ActiveWorkspace
      controller={state.controller}
      attempt={attempt}
      questions={questions}
      onFinished={onFinished}
    />
  );
}
