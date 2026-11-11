import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Clock3 } from 'lucide-react';
import {
  finishPractice,
  practiceAttemptOptions,
  practiceSetsOptions,
  startPractice,
  submitPracticeAnswer,
  type PracticeAttempt,
  type PracticeAnswerInput,
  type PracticeSet,
} from '@/entities/practice';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import './account-practice.css';

function SetsGroup({
  title,
  sets,
  onStart,
  pendingId,
}: {
  title: string;
  sets: PracticeSet[];
  onStart: (id: string) => void;
  pendingId: string | null;
}) {
  if (!sets.length) return null;
  return (
    <section className="account-practice__group" aria-label={title}>
      <h2>{title}</h2>
      <div className="account-practice__sets">
        {sets.map((set) => (
          <article className="account-practice__set" key={set.id}>
            <h3>{set.title}</h3>
            <p className="account-practice__meta">
              <Clock3 size={16} aria-hidden="true" /> {set.minutes} мин ·{' '}
              {set.questionCount} вопросов
            </p>
            {set.lastResult && (
              <p>
                Последний результат: {set.lastResult.correct} из{' '}
                {set.lastResult.total}
              </p>
            )}
            {set.available ? (
              <Button
                loading={pendingId === set.id}
                disabled={pendingId !== null}
                onClick={() => {
                  onStart(set.id);
                }}
              >
                {set.activeAttemptId ? 'Продолжить' : 'Начать'}
              </Button>
            ) : (
              <p className="account-practice__unavailable">
                Задания для тренировки готовятся
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function PracticeSets() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const sets = useQuery(practiceSetsOptions());
  const start = useMutation({
    mutationFn: ({ setId }: { setId: string }) =>
      startPractice(setId, new AbortController().signal),
    onSuccess: (attempt) => {
      client.setQueryData(practiceAttemptOptions(attempt.id).queryKey, attempt);
      void client.invalidateQueries({
        queryKey: practiceSetsOptions().queryKey,
      });
      void navigate({ to: '/practice', search: { attempt: attempt.id } });
    },
    retry: false,
  });
  if (sets.isPending) return <LoadingState text="Загружаем тренировки…" />;
  if (!sets.data)
    return (
      <ErrorState
        title="Не удалось загрузить тренировки"
        error={sets.error}
        onRetry={() => void sets.refetch()}
      />
    );
  return (
    <div className="account-practice">
      <header className="account-heading">
        <h1>Практика</h1>
        <p>Выберите тренировку. Разбор появится сразу после ответа.</p>
      </header>
      {start.isError && (
        <p role="alert" className="account-practice__error">
          {errorMessage(start.error)}
        </p>
      )}
      <SetsGroup
        title="Основной ОРТ"
        sets={sets.data.sets.filter((set) => set.group === 'main')}
        onStart={(setId) => {
          start.mutate({ setId });
        }}
        pendingId={start.isPending ? start.variables.setId : null}
      />
      <SetsGroup
        title="Предметные тесты"
        sets={sets.data.sets.filter((set) => set.group === 'subject')}
        onStart={(setId) => {
          start.mutate({ setId });
        }}
        pendingId={start.isPending ? start.variables.setId : null}
      />
    </div>
  );
}

function PracticeSession({ attemptId }: { attemptId: string }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const attemptQuery = useQuery({
    ...practiceAttemptOptions(attemptId),
    refetchOnWindowFocus: true,
  });
  const [chosen, setChosen] = useState<PracticeAnswerInput['optionId'] | null>(
    null,
  );
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const answer = useMutation({
    mutationFn: (input: PracticeAnswerInput) =>
      submitPracticeAnswer(attemptId, input, new AbortController().signal),
    onSuccess: (result) => {
      client.setQueryData<PracticeAttempt>(
        practiceAttemptOptions(attemptId).queryKey,
        (previous) =>
          previous
            ? {
                ...previous,
                progress: result.progress,
                questions: previous.questions.map((item) =>
                  item.id === result.questionId
                    ? { ...item, review: result.review }
                    : item,
                ),
              }
            : previous,
      );
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void client.invalidateQueries({
          queryKey: practiceAttemptOptions(attemptId).queryKey,
        });
    },
    retry: false,
  });
  const finish = useMutation({
    mutationFn: () => finishPractice(attemptId, new AbortController().signal),
    onSuccess: (result) => {
      client.setQueryData<PracticeAttempt>(
        practiceAttemptOptions(attemptId).queryKey,
        (previous) =>
          previous
            ? {
                ...previous,
                status: 'finished',
                finishedAt: result.finishedAt,
                result,
              }
            : previous,
      );
      void client.invalidateQueries({
        queryKey: practiceSetsOptions().queryKey,
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void client.invalidateQueries({
          queryKey: practiceAttemptOptions(attemptId).queryKey,
        });
    },
    retry: false,
  });
  const back = () => void navigate({ to: '/practice', search: {} });
  if (attemptQuery.isPending)
    return <LoadingState text="Загружаем тренировку…" />;
  if (!attemptQuery.data)
    return (
      <ErrorState
        title="Не удалось загрузить тренировку"
        error={attemptQuery.error}
        onRetry={() => void attemptQuery.refetch()}
      />
    );
  const attempt = attemptQuery.data;
  if (attempt.status === 'finished')
    return (
      <div className="account-practice">
        <button type="button" className="account-practice__back" onClick={back}>
          <ArrowLeft size={17} /> Все тренировки
        </button>
        <header className="account-heading">
          <h1>Тренировка завершена</h1>
        </header>
        <div className="account-practice__result">
          <strong>
            {attempt.result?.correct ?? attempt.progress.correct} из{' '}
            {attempt.result?.total ?? attempt.progress.total}
          </strong>
          <p>Это результат тренировки, не официальный балл ОРТ.</p>
          <Button onClick={back}>К тренировкам</Button>
        </div>
      </div>
    );
  const firstUnanswered = attempt.questions.findIndex(
    (item) => item.review === null,
  );
  const index =
    selectedIndex ??
    (firstUnanswered === -1
      ? Math.max(0, attempt.questions.length - 1)
      : firstUnanswered);
  const question = attempt.questions[index];
  if (!question)
    return (
      <ErrorState
        title="В тренировке нет вопросов"
        error={new Error('empty')}
        onRetry={back}
      />
    );
  const complete = attempt.progress.answered === attempt.progress.total;
  const next = () => {
    setSelectedIndex(index + 1);
    setChosen(null);
    answer.reset();
  };
  return (
    <div className="account-practice">
      <button type="button" className="account-practice__back" onClick={back}>
        <ArrowLeft size={17} /> Все тренировки
      </button>
      <header className="account-heading">
        <h1>{attempt.title}</h1>
        <p>
          Вопрос {index + 1} из {attempt.questions.length} · отвечено{' '}
          {attempt.progress.answered}
        </p>
      </header>
      <div className="account-practice__question">
        <p className="account-practice__topic">{question.topic}</p>
        <h2>{question.stem}</h2>
        {(question.columnA !== null || question.columnB !== null) && (
          <div className="account-practice__columns">
            <div>
              <strong>А</strong>
              <p>{question.columnA}</p>
            </div>
            <div>
              <strong>Б</strong>
              <p>{question.columnB}</p>
            </div>
          </div>
        )}
        <fieldset disabled={question.review !== null || answer.isPending}>
          <legend>Выберите ответ</legend>
          {question.options.map((option) => (
            <label className="account-practice__option" key={option.id}>
              <input
                type="radio"
                name={`practice-${question.id}`}
                value={option.id}
                checked={
                  question.review?.selectedOptionId === option.id ||
                  (question.review === null && chosen === option.id)
                }
                onChange={() => {
                  setChosen(option.id);
                }}
              />
              <span>
                {option.id}. {option.text}
              </span>
            </label>
          ))}
        </fieldset>
        {question.review && (
          <div
            className={`account-practice__review ${question.review.correct ? 'account-practice__review--correct' : ''}`}
            role="status"
          >
            <strong>
              {question.review.correct
                ? 'Верно'
                : `Верный ответ: ${question.review.correctOptionId}. ${question.review.correctText}`}
            </strong>
            <p>{question.review.explanation}</p>
          </div>
        )}
        {answer.isError && (
          <p role="alert" className="account-practice__error">
            {errorMessage(answer.error)}
          </p>
        )}
        {finish.isError && (
          <p role="alert" className="account-practice__error">
            {errorMessage(finish.error)}
          </p>
        )}
        <div className="account-practice__actions">
          {!question.review && (
            <Button
              disabled={!chosen}
              loading={answer.isPending}
              onClick={() => {
                if (chosen)
                  answer.mutate({ questionId: question.id, optionId: chosen });
              }}
            >
              Проверить ответ
            </Button>
          )}
          {question.review && index < attempt.questions.length - 1 && (
            <Button onClick={next}>
              Следующий вопрос <ArrowRight size={16} />
            </Button>
          )}
          {complete && index === attempt.questions.length - 1 && (
            <Button
              loading={finish.isPending}
              onClick={() => {
                finish.mutate();
              }}
            >
              Завершить тренировку
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AccountPractice({ attemptId }: { attemptId?: string }) {
  return attemptId ? (
    <PracticeSession key={attemptId} attemptId={attemptId} />
  ) : (
    <PracticeSets />
  );
}
