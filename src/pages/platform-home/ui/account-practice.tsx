import { useEffect, useRef, useState } from 'react';
import { track } from '@/shared/lib/analytics';
import { SaveButton } from '@/features/save-item';
import { ReportItem } from '@/features/report-item';
import {
  StreakCelebration,
  refreshStreak,
  useStreakCelebration,
} from '@/features/streak';
import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Clock3,
  Check,
  X,
  Volume2,
  VolumeX,
  Target,
  CircleCheck,
} from 'lucide-react';
import {
  finishPractice,
  practiceAttemptOptions,
  practicePassagesOptions,
  practiceSetsOptions,
  startPractice,
  submitPracticeAnswer,
} from '../model/practice/api';
import {
  type PracticeAttempt,
  type PracticeAnswerInput,
  type PracticeSet,
} from '../model/practice/schema';
import { ApiError, errorMessage } from '@/shared/api';
import {
  Button,
  ErrorState,
  LoadingState,
  AnswerFeedback,
  MathText,
  MathReferenceProvider,
  QuestionVisuals,
  LessonDialog,
  ResultCount,
  LessonReviewArt,
} from '@/shared/ui';
import { useFeedbackSounds } from '@/shared/lib/audio';
import {
  learningProgressOptions,
  learningHistoryOptions,
} from '@/entities/learning';
import '@/shared/ui/learning-workspace.css';
import './account-practice.css';
import { PracticeDailyGoals } from './practice-daily-goals';
import { UnitPractice } from './unit-practice';
import { practiceArt } from './practice-art';
import { PracticeExplanation } from './practice-explanation';
import { usePracticeRepetition } from '../model/use-practice-repetition';
import { MikiCompanion, type MikiReaction } from '@/shared/ui/miki';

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
        {sets.map((set) => {
          const art = practiceArt(set);
          const shortTitle = set.title.replace(/^Тренировка:\s*/i, '');
          const displayTitle =
            shortTitle.charAt(0).toUpperCase() + shortTitle.slice(1);
          return (
            <article
              className="account-practice__set"
              data-available={set.available}
              key={set.id}
            >
              <div className="account-practice__copy">
                <h3 id={`practice-title-${set.id}`}>{displayTitle}</h3>
                <p className="account-practice__description">
                  {art.description}
                </p>
                <p className="account-practice__meta">
                  <Clock3 size={15} aria-hidden="true" /> {set.minutes} мин ·{' '}
                  {set.questionCount} вопросов
                </p>
                {set.lastResult && (
                  <p className="account-practice__last-result">
                    Последний результат: {set.lastResult.correct} из{' '}
                    {set.lastResult.total}
                  </p>
                )}
                {set.available ? (
                  <Button
                    variant="ghost"
                    className="account-practice__start"
                    aria-describedby={`practice-title-${set.id}`}
                    loading={pendingId === set.id}
                    disabled={pendingId !== null}
                    onClick={() => {
                      onStart(set.id);
                    }}
                  >
                    {set.activeAttemptId ? 'Продолжить' : 'Начать'}{' '}
                    <ArrowRight size={18} aria-hidden="true" />
                  </Button>
                ) : (
                  <p className="account-practice__unavailable">
                    Задания для тренировки готовятся
                  </p>
                )}
              </div>
              <img
                className="account-practice__art"
                src={art.src}
                alt=""
                width="192"
                height="192"
                loading="lazy"
                decoding="async"
              />
            </article>
          );
        })}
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
    onSuccess: (attempt, { setId }) => {
      track('practice_start', { item_id: setId });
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
      {sets.data.sets.length === 0 && (
        <p>Тренировки готовятся. Попробуйте зайти позже.</p>
      )}
      {start.isError && (
        <p role="alert" className="account-practice__error">
          {errorMessage(start.error)}
        </p>
      )}
      <div className="practice-catalogue-layout">
        <div className="practice-catalogue-list">
          <UnitPractice />
          <SetsGroup
            title="Основной ОРТ"
            sets={sets.data.sets.filter((set) => set.group === 'main')}
            onStart={(setId) => {
              const activeId = sets.data.sets.find(
                (set) => set.id === setId,
              )?.activeAttemptId;
              if (activeId)
                void navigate({
                  to: '/practice',
                  search: { attempt: activeId },
                });
              else start.mutate({ setId });
            }}
            pendingId={start.isPending ? start.variables.setId : null}
          />
          <SetsGroup
            title="Предметные тесты"
            sets={sets.data.sets.filter((set) => set.group === 'subject')}
            onStart={(setId) => {
              const activeId = sets.data.sets.find(
                (set) => set.id === setId,
              )?.activeAttemptId;
              if (activeId)
                void navigate({
                  to: '/practice',
                  search: { attempt: activeId },
                });
              else start.mutate({ setId });
            }}
            pendingId={start.isPending ? start.variables.setId : null}
          />
        </div>
        <PracticeDailyGoals />
      </div>
    </div>
  );
}

function PracticeSession({ attemptId }: { attemptId: string }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const celebration = useStreakCelebration();
  const busy = useRef(false);
  const attemptQuery = useQuery({
    ...practiceAttemptOptions(attemptId),
    refetchOnWindowFocus: () => !busy.current,
    refetchOnReconnect: () => !busy.current,
  });
  const [selection, setSelection] = useState<PracticeAnswerInput | null>(null);
  const sounds = useFeedbackSounds();
  const heading = useRef<HTMLHeadingElement>(null);
  const [dialog, setDialog] = useState<'exit' | 'explanation' | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const correctStreak = useRef(0);
  const [mikiReaction, setMikiReaction] = useState<MikiReaction>();
  function reactToAnswer(correct: boolean) {
    correctStreak.current = correct ? correctStreak.current + 1 : 0;
    setMikiReaction({
      id: crypto.randomUUID(),
      state: correct
        ? correctStreak.current >= 3
          ? 'celebrate'
          : 'correct'
        : 'wrong',
    });
  }
  const answer = useMutation({
    mutationFn: (input: PracticeAnswerInput) =>
      submitPracticeAnswer(attemptId, input, new AbortController().signal),
    onSuccess: (result) => {
      reactToAnswer(result.review.correct);
      sounds.play(result.review.correct ? 'success' : 'mistake');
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
      track('practice_finish', { item_id: result.setId });
      sounds.play('complete');
      refreshStreak(client);
      void client.invalidateQueries({
        queryKey: learningProgressOptions().queryKey,
      });
      void client.invalidateQueries({
        queryKey: learningHistoryOptions().queryKey,
      });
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
  const continueAfterResult = () => {
    celebration.continueAfterResult(finish.data?.streak, back);
  };
  const attempt = attemptQuery.data;
  const hasReading =
    attempt?.subjectId === 'reading' && attempt.status === 'active';
  const passages = useQuery({
    ...practicePassagesOptions(attemptId),
    enabled: hasReading,
  });
  const repetition = usePracticeRepetition(attemptId, attempt);
  const repeating = repetition.phase === 'question';
  const repeatIntro = repetition.phase === 'intro';
  const firstUnanswered =
    attempt?.questions.findIndex((item) => item.review === null) ?? -1;
  const index =
    selectedIndex ??
    (firstUnanswered === -1
      ? Math.max(0, (attempt?.questions.length ?? 1) - 1)
      : firstUnanswered);
  const question = repeating ? repetition.question : attempt?.questions[index];
  const passageId = passages.data?.questions.find(
    (item) => item.questionId === question?.id,
  )?.passageId;
  const passage = passages.data?.passages.find((item) => item.id === passageId);
  const waitForPassage =
    hasReading && (!passages.data || Boolean(passageId && !passage));
  const review = repeating ? repetition.feedback : question?.review;
  const chosen =
    selection?.questionId === question?.id ? selection?.optionId : null;
  const finished = attempt?.status === 'finished';
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [question?.id, finished, repeatIntro]);
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if (
        dialog ||
        waitForPassage ||
        busy.current ||
        review ||
        repeatIntro ||
        finished ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(
            event.target.tagName,
          ))
      )
        return;
      const option = question?.options[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        setSelection({ questionId: question.id, optionId: option.id });
      }
    }
    window.addEventListener('keydown', handle);
    return () => {
      window.removeEventListener('keydown', handle);
    };
  }, [question, review, dialog, finished, repeatIntro, waitForPassage]);
  async function submit() {
    if (busy.current || !question || !chosen || review) return;
    if (repeating) {
      sounds.prepare();
      const feedback = repetition.answer(chosen);
      if (feedback) {
        reactToAnswer(feedback.correct);
        sounds.play(feedback.correct ? 'success' : 'mistake');
      }
      return;
    }
    busy.current = true;
    // Pin the visible question before the ACK changes firstUnanswered.
    setSelectedIndex(index);
    sounds.prepare();
    await client.cancelQueries({
      queryKey: practiceAttemptOptions(attemptId).queryKey,
    });
    try {
      await answer.mutateAsync({ questionId: question.id, optionId: chosen });
    } catch {
      /* The mutation renders the error and preserves the selection. */
    } finally {
      busy.current = false;
    }
  }
  async function complete() {
    if (busy.current) return;
    if (repetition.remaining.length) {
      sounds.prepare();
      sounds.play('review');
      repetition.introduce();
      return;
    }
    busy.current = true;
    sounds.prepare();
    await client.cancelQueries({
      queryKey: practiceAttemptOptions(attemptId).queryKey,
    });
    try {
      await finish.mutateAsync();
    } catch {
      /* Keep the attempt available for a manual retry. */
    } finally {
      busy.current = false;
    }
  }
  const next = () => {
    if (repeating) {
      repetition.next();
      setSelection(null);
      return;
    }
    const unanswered =
      attempt?.questions.findIndex((item) => item.review === null) ?? -1;
    setSelectedIndex(unanswered >= 0 ? unanswered : index + 1);
    setSelection(null);
    answer.reset();
  };
  if (attemptQuery.isPending)
    return <LoadingState text="Загружаем тренировку…" />;
  if (!attempt)
    return (
      <ErrorState
        title="Не удалось загрузить тренировку"
        error={attemptQuery.error}
        onRetry={() => void attemptQuery.refetch()}
        recovery={<Button onClick={back}>К тренировкам</Button>}
      />
    );
  if (waitForPassage) {
    if (passages.isPending) return <LoadingState text="Загружаем текст…" />;
    return (
      <ErrorState
        title="Не удалось загрузить текст"
        error={passages.error ?? 'Попробуйте загрузить тренировку ещё раз.'}
        onRetry={() => void passages.refetch()}
        recovery={
          <Button variant="outline" onClick={back}>
            К тренировкам
          </Button>
        }
      />
    );
  }
  if (!question && !finished)
    return (
      <ErrorState
        title="В тренировке нет вопросов"
        error="Выберите другую тренировку."
        recovery={<Button onClick={back}>К тренировкам</Button>}
      />
    );
  const correct = attempt.result?.correct ?? attempt.progress.correct;
  const total = attempt.result?.total ?? attempt.progress.total;
  const allAnswered =
    attempt.questions.length > 0 &&
    attempt.questions.every((item) => item.review !== null);
  const progress = finished
    ? 100
    : total
      ? (attempt.progress.answered / total) * 100
      : 0;
  return (
    <div className="lesson-workspace practice-workspace">
      <header className="lesson-header">
        <div className="lesson-header__inner">
          <button
            className="lesson-icon-button"
            aria-label="Выйти из тренировки"
            disabled={answer.isPending || finish.isPending}
            onClick={() => {
              if (finished) continueAfterResult();
              else setDialog('exit');
            }}
          >
            <X size={24} />
          </button>
          <div className="lesson-header__progress">
            <div className="lesson-header__labels">
              <span>{attempt.title}</span>
              <span>
                {finished
                  ? 'Тренировка завершена'
                  : repeating || repeatIntro
                    ? `Повтор ошибок · осталось ${String(repetition.remaining.length)}`
                    : `Вопрос ${String(index + 1)} из ${String(attempt.questions.length)}`}
              </span>
            </div>
            <div
              className="lesson-progress"
              role="progressbar"
              aria-label="Прогресс тренировки"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <span
                style={{ transform: `scaleX(${String(progress / 100)})` }}
              />
            </div>
          </div>
          <button
            className="lesson-icon-button"
            aria-label={sounds.enabled ? 'Выключить звук' : 'Включить звук'}
            aria-pressed={sounds.enabled}
            onClick={sounds.toggle}
          >
            {sounds.enabled ? <Volume2 size={22} /> : <VolumeX size={22} />}
          </button>
        </div>
      </header>
      <main className="lesson-main" id="platform-main">
        {finished ? (
          <section className="lesson-interlude lesson-result">
            <MikiCompanion
              className="miki-result"
              size={160}
              decorative
              reaction={{
                id: attempt.id,
                state:
                  total > 0 && correct / total >= 0.8 ? 'celebrate' : 'hello',
              }}
            />
            <h1 ref={heading} tabIndex={-1}>
              Тренировка завершена
            </h1>
            <p>
              {correct === total && total > 0
                ? 'Все ответы верны. Отличная работа!'
                : 'Вы потренировались и разобрали ответы.'}
            </p>
            <dl className="lesson-result__stats">
              <div>
                <Target size={24} />
                <dt>С первой попытки</dt>
                <dd>
                  <ResultCount
                    value={total ? Math.round((correct / total) * 100) : 0}
                    suffix="%"
                  />
                </dd>
              </div>
              <div>
                <CircleCheck size={24} />
                <dt>Верных ответов</dt>
                <dd>
                  <ResultCount value={correct} /> из {total}
                </dd>
              </div>
            </dl>
            <div className="lesson-result__actions">
              <Button onClick={continueAfterResult}>
                К тренировкам <ArrowRight size={18} />
              </Button>
            </div>
          </section>
        ) : repeatIntro ? (
          <section className="lesson-interlude lesson-review">
            <LessonReviewArt />
            <h1 ref={heading} tabIndex={-1}>
              Закрепим сложные моменты
            </h1>
            <p>
              Вернёмся к вопросам, в которых были ошибки.
              <br />
              Теперь у вас есть объяснения — попробуйте ещё раз.
            </p>
            <span className="lesson-interlude__count">
              Вопросов для повторения: {repetition.remaining.length}
            </span>
          </section>
        ) : (
          question && (
            <MathReferenceProvider key={question.id}>
              <section
                className="lesson-question practice-question"
                key={question.id}
              >
                {passage && (
                  <details className="account-practice__passage" open>
                    <summary>{passage.title}</summary>
                    {passage.paragraphs?.map((text, index) => (
                      <p key={index}>{text}</p>
                    ))}
                    {[passage.textA, passage.textB].map(
                      (part, index) =>
                        part && (
                          <div key={index}>
                            <h2>{part.title}</h2>
                            {part.paragraphs.map((text, paragraph) => (
                              <p key={paragraph}>{text}</p>
                            ))}
                          </div>
                        ),
                    )}
                    {passage.attribution && <p>{passage.attribution}</p>}
                  </details>
                )}
                <div className="practice-question__heading">
                  <h1
                    className="question-text"
                    ref={heading}
                    tabIndex={-1}
                    aria-label={question.stem || question.prompt}
                  >
                    <MathText text={question.stem || question.prompt} />
                  </h1>
                  <div className="practice-question__tools">
                    <SaveButton kind="bank_item" id={question.id} />
                    <ReportItem itemId={question.id} />
                  </div>
                </div>
                <QuestionVisuals
                  figure={question.figure}
                  graph={question.graph}
                />
                {(question.columnA !== null || question.columnB !== null) && (
                  <div className="account-practice__columns">
                    <div>
                      <strong>А</strong>
                      <p>
                        <MathText text={question.columnA ?? ''} />
                      </p>
                    </div>
                    <div>
                      <strong>Б</strong>
                      <p>
                        <MathText text={question.columnB ?? ''} />
                      </p>
                    </div>
                  </div>
                )}
                <fieldset
                  className="lesson-options"
                  disabled={
                    Boolean(review) || answer.isPending || finish.isPending
                  }
                >
                  <legend className="sr-only">Выберите ответ</legend>
                  {question.options.map((option) => {
                    const selected =
                      (review?.selectedOptionId ?? chosen) === option.id;
                    const result =
                      review && selected
                        ? review.correct
                          ? 'correct'
                          : 'incorrect'
                        : '';
                    return (
                      <label
                        key={option.id}
                        className={`lesson-option ${selected ? 'is-selected' : ''} ${result ? `is-${result}` : ''}`}
                      >
                        <input
                          type="radio"
                          name={`practice-${question.id}`}
                          aria-label={`${option.id}. ${option.text}`}
                          checked={selected}
                          onChange={() => {
                            setSelection({
                              questionId: question.id,
                              optionId: option.id,
                            });
                          }}
                        />
                        <span className="lesson-option__text">
                          <MathText text={option.text} bigFractions />
                        </span>
                        <span
                          className="lesson-option__result"
                          aria-hidden="true"
                        >
                          {result ? (
                            result === 'correct' ? (
                              <Check size={20} />
                            ) : (
                              <X size={20} />
                            )
                          ) : (
                            option.id
                          )}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <p className="lesson-question__help">
                  {review
                    ? 'Изучите объяснение или продолжайте тренировку.'
                    : 'Выберите ответ, затем нажмите «Проверить ответ».'}
                </p>
              </section>
            </MathReferenceProvider>
          )
        )}
      </main>
      {celebration.active && (
        <StreakCelebration
          change={celebration.active}
          onContinue={celebration.acknowledge}
        />
      )}
      {!finished && question && (
        <footer
          className={`lesson-footer ${review && !repeatIntro ? (review.correct ? 'lesson-footer--correct' : 'lesson-footer--incorrect') : ''}`}
        >
          <div className="lesson-footer__inner">
            <div className="lesson-footer__message" role="status">
              <span className="practice-miki-slot" aria-hidden="true">
                {review && !repeatIntro && (
                  <MikiCompanion
                    size="var(--practice-miki-size)"
                    reaction={mikiReaction}
                    active={dialog === null}
                    decorative
                  />
                )}
              </span>
              {repeatIntro ? (
                <span className="lesson-footer__hint">
                  Практика помогает закрепить знания.
                </span>
              ) : review ? (
                <AnswerFeedback
                  correct={review.correct}
                  description={
                    review.correct ? (
                      'Можно двигаться дальше.'
                    ) : (
                      <MathText
                        text={`Верный ответ: ${review.correctOptionId}. ${review.correctText}`}
                      />
                    )
                  }
                />
              ) : (
                <span className="lesson-footer__hint">
                  Не торопитесь. Время не ограничено.
                </span>
              )}
            </div>
            <div className="lesson-footer__actions">
              {review && !repeatIntro && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDialog('explanation');
                  }}
                >
                  Почему?
                </Button>
              )}
              {repeatIntro ? (
                <Button
                  onClick={() => {
                    repetition.next();
                    setSelection(null);
                  }}
                >
                  Повторить ошибки
                </Button>
              ) : !review ? (
                <Button
                  disabled={!chosen}
                  loading={answer.isPending}
                  loadingLabel="Сохраняем…"
                  onClick={() => void submit()}
                >
                  Проверить ответ
                </Button>
              ) : repeating && repetition.remaining.length ? (
                <Button onClick={next}>
                  Продолжить <ArrowRight size={18} />
                </Button>
              ) : allAnswered ? (
                <Button
                  loading={finish.isPending}
                  onClick={() => void complete()}
                >
                  {repetition.remaining.length
                    ? 'К повторению ошибок'
                    : 'Завершить тренировку'}
                </Button>
              ) : (
                <Button onClick={next}>
                  Следующий вопрос <ArrowRight size={18} />
                </Button>
              )}
            </div>
            {repetition.error && (
              <p role="alert" className="lesson-save-error">
                {repetition.error}
              </p>
            )}
            {(answer.isError || finish.isError) && (
              <p role="alert" className="lesson-save-error">
                {errorMessage(answer.error ?? finish.error)} Проверьте
                соединение и повторите действие.
              </p>
            )}
          </div>
        </footer>
      )}
      <LessonDialog
        open={dialog === 'explanation'}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        title="Разберём ответ"
        className="practice-explanation-dialog"
        description="Посмотрите, как получить правильный ответ."
      >
        {review && question && (
          <PracticeExplanation
            key={question.id}
            review={review}
            question={question}
          />
        )}
        <div className="lesson-dialog__actions">
          <Button
            onClick={() => {
              setDialog(null);
            }}
          >
            Понятно
          </Button>
        </div>
      </LessonDialog>
      <LessonDialog
        open={dialog === 'exit'}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        title="Выйти из тренировки?"
        description="Отправленные ответы сохранены. Можно вернуться к тренировке позже."
      >
        <div className="lesson-dialog__actions">
          <Button variant="ghost" onClick={back}>
            Выйти
          </Button>
          <Button
            onClick={() => {
              setDialog(null);
            }}
          >
            Продолжить тренировку
          </Button>
        </div>
      </LessonDialog>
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
