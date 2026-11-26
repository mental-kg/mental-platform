import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { z } from 'zod';
import {
  finishLearnSession,
  learnMeOptions,
  learnSessionOptions,
  learnSubjectFromSlug,
  type LearnReceipt,
  type LearnResult,
  type LearnSession,
} from '@/entities/learning-path';
import {
  LearnActionError,
  learnResultKey,
  updateLearnAfterFinish,
} from '@/features/learn-activity';
import { SaveButton } from '@/features/save-item';
import { ReportItem } from '@/features/report-item';
import { LearnPassageView } from '@/features/learn-material';
import { ApiError } from '@/shared/api';
import { useFeedbackSounds } from '@/shared/lib/audio';
import {
  Button,
  ErrorState,
  LoadingState,
  MathReferenceProvider,
  focusLessonHeading,
  Miki,
} from '@/shared/ui';
import { MikiCompanion } from '@/shared/ui/miki';
import { kindLabel, nextAnswer, nextCorrectRun } from '../model/session-flow';
import { retrySameAnswer, useLearnAnswer } from '../model/use-learn-answer';
import { useSessionClock } from '../model/use-session-clock';
import { SessionFrame } from './session-frame';
import { SessionOutcome } from './session-outcome';
import {
  SessionExplanation,
  SessionFeedback,
  SessionQuestion,
} from './session-question';
import './learning-session.css';

const back = (
  <Link className="learn-text-button" to="/path">
    К пути
  </Link>
);

export function LearningSessionPage({ id }: { id: string }) {
  if (!z.uuid().safeParse(id).success)
    return (
      <ErrorState
        title="Занятие не найдено"
        error="Открой занятие с пути."
        recovery={back}
      />
    );
  return <LoadedSession id={id} />;
}

function LoadedSession({ id }: { id: string }) {
  const session = useQuery(learnSessionOptions(id));
  if (session.isError) {
    const missing =
      session.error instanceof ApiError && session.error.status === 404;
    return (
      <ErrorState
        title={missing ? 'Занятие не найдено' : 'Не удалось открыть занятие'}
        error={session.error}
        recovery={back}
        {...(!missing ? { onRetry: () => void session.refetch() } : {})}
      />
    );
  }
  if (!session.data) return <LoadingState text="Открываем занятие…" />;
  return <SessionAttempt key={id} session={session.data} />;
}

function SessionAttempt({ session }: { session: LearnSession }) {
  const client = useQueryClient();
  const sounds = useFeedbackSounds();
  const observedMe = useQuery(learnMeOptions());
  const confirmed = useQuery<LearnResult>({
    queryKey: learnResultKey(session.id),
    queryFn: skipToken,
  });
  const [feedback, setFeedback] = useState<LearnReceipt | null>(null);
  const [run, setRun] = useState({ sequence: session.sequence, count: 0 });
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [milestoneAt, setMilestoneAt] = useState<number | null>(null);
  const [validId, setValidId] = useState('');
  const [showStreak, setShowStreak] = useState(false);
  const formId = useId();
  const finishing = useRef(false);
  const advance = useRef<HTMLButtonElement>(null);
  const ms = useSessionClock(session);
  const subject = learnSubjectFromSlug(session.sectionSlug ?? session.unitSlug);
  const expired = ms === 0;
  const accept = useLearnAnswer(session.id, (receipt) => {
    setFeedback(receipt);
    setRun((previous) => nextCorrectRun(previous, receipt));
    if (receipt.isCorrect != null)
      sounds.play(receipt.isCorrect ? 'success' : 'mistake');
  });

  const refreshSession = useCallback(() => {
    void client.invalidateQueries({
      queryKey: learnSessionOptions(session.id).queryKey,
    });
  }, [client, session.id]);

  const finish = useMutation({
    mutationFn: () =>
      finishLearnSession(session.id, new AbortController().signal),
    onSuccess: (result) => {
      const cached = observedMe.data?.streak;
      updateLearnAfterFinish(client, session, result);
      if (!session.finishedAt) {
        sounds.play('complete');
        if (
          result.streakCurrent != null &&
          cached &&
          result.streakCurrent > cached.current &&
          !cached.activeToday
        )
          setShowStreak(true);
      }
    },
    onError: (error) => {
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 422)
      )
        refreshSession();
    },
    onSettled: () => {
      finishing.current = false;
    },
  });
  const { mutate: finishSession, status: finishStatus } = finish;
  const answerPending = accept.mutation.isPending;
  useEffect(() => {
    if (
      (expired || session.finishedAt) &&
      !confirmed.data &&
      !answerPending &&
      !finishing.current &&
      finishStatus === 'idle'
    ) {
      finishing.current = true;
      finishSession();
    }
  }, [
    answerPending,
    confirmed.data,
    expired,
    finishSession,
    finishStatus,
    session.finishedAt,
  ]);

  useEffect(() => {
    if (feedback) advance.current?.focus({ preventScroll: true });
  }, [feedback]);

  const onValidity = useCallback((id: string, valid: boolean) => {
    setValidId(valid ? id : '');
  }, []);

  if (confirmed.data) {
    return (
      <SessionOutcome
        session={session}
        result={confirmed.data}
        sound={sounds}
        showStreak={showStreak}
        dismissStreak={() => {
          setShowStreak(false);
        }}
      />
    );
  }

  const saved = feedback?.sequence === session.sequence ? feedback : null;
  const showMilestone = Boolean(
    saved && saved.sequence === milestoneAt && !expired && !session.finishedAt,
  );
  const current = saved
    ? session.questions.find((question) => question.id === saved.itemId)
    : session.questions.find(
        (question) => !session.answeredItemIds.includes(question.id),
      );
  const blocked =
    answerPending || finish.isPending || expired || Boolean(session.finishedAt);
  const submitted = accept.mutation.variables;
  const currentAttempt =
    submitted &&
    submitted.sequence === session.sequence + 1 &&
    submitted.itemId === current?.id
      ? submitted
      : undefined;
  const retryAnswer = retrySameAnswer(accept.mutation.error)
    ? currentAttempt
    : undefined;
  const passage = current?.passageId
    ? session.passages.find((item) => item.id === current.passageId)
    : undefined;
  const total = Math.max(
    session.total,
    session.questions.length,
    session.sequence,
  );
  const title = kindLabel[session.kind];

  function complete() {
    if (answerPending || finishing.current) return;
    sounds.prepare();
    finishing.current = true;
    setFeedback(null);
    finishSession();
  }

  const lastQuestion = session.questions.every((question) =>
    session.answeredItemIds.includes(question.id),
  );
  const pendingMilestone = Boolean(
    saved &&
    !showMilestone &&
    run.count === 5 &&
    run.sequence === saved.sequence,
  );
  const nextLabel =
    lastQuestion && !pendingMilestone
      ? 'Завершить занятие'
      : showMilestone || pendingMilestone
        ? 'Продолжить'
        : 'Следующий вопрос';

  function advanceQuestion() {
    if (!saved) return;
    if (pendingMilestone) {
      setMilestoneAt(saved.sequence);
      return;
    }
    setMilestoneAt(null);
    if (lastQuestion) complete();
    else setFeedback(null);
  }

  const body =
    !current || expired || session.finishedAt ? (
      <section className="lesson-interlude learn-ready-to-finish">
        <h2 tabIndex={-1} ref={focusLessonHeading}>
          {expired
            ? 'Время вышло'
            : session.finishedAt
              ? 'Занятие завершено'
              : 'Все ответы приняты'}
        </h2>
        {finish.isPending && <p role="status">Получаем итог…</p>}
      </section>
    ) : showMilestone ? (
      <section className="lesson-interlude lesson-review learn-session-milestone">
        <Miki state="streak" size="clamp(150px, 22vw, 220px)" label="" />
        <h2 tabIndex={-1} ref={focusLessonHeading}>
          5 верных ответов подряд!
        </h2>
      </section>
    ) : (
      <>
        {passage && <LearnPassageView key={passage.id} passage={passage} />}
        <MathReferenceProvider key={current.id}>
          <SessionQuestion
            question={current}
            actions={
              <>
                <SaveButton kind="bank_item" id={current.id} />
                <ReportItem itemId={current.id} />
              </>
            }
            submitted={saved}
            submittedAnswer={accept.mutation.variables?.answer}
            formId={formId}
            disabled={blocked || Boolean(retryAnswer)}
            similar={current.id === session.similarId}
            diagnostic={session.kind === 'diagnostic'}
            onValidity={onValidity}
            onAnswer={(answer, hintUsed) => {
              sounds.prepare();
              accept.send(nextAnswer(session, current.id, answer, hintUsed));
            }}
          />
        </MathReferenceProvider>
      </>
    );

  return (
    <SessionFrame
      title={title}
      topic={current?.topic}
      busy={answerPending || finish.isPending}
      questionNumber={
        current ? session.questions.indexOf(current) + 1 : undefined
      }
      sound={sounds}
      done={session.sequence}
      total={total}
      ms={ms}
      subject={subject}
      unitSlug={session.unitSlug}
      wide={Boolean(passage) && !showMilestone}
      body={body}
      footer={
        <>
          <footer
            className={`lesson-footer ${showMilestone || !saved?.feedback ? '' : saved.feedback.isCorrect ? 'lesson-footer--correct' : 'lesson-footer--incorrect'}`}
          >
            <div className="lesson-footer__inner">
              <div className="lesson-footer__message" role="status">
                <span className="lesson-miki-slot" aria-hidden="true">
                  {saved?.feedback && !showMilestone && !expired && (
                    <MikiCompanion
                      size="var(--lesson-miki-size)"
                      active={!explanationOpen}
                      decorative
                      reaction={{
                        id: saved.sequence,
                        state: saved.feedback.isCorrect
                          ? run.count >= 3
                            ? 'celebrate'
                            : 'correct'
                          : 'wrong',
                      }}
                    />
                  )}
                </span>
                {saved && current && !expired && !showMilestone ? (
                  <SessionFeedback question={current} receipt={saved} />
                ) : ms === null && !showMilestone && current ? (
                  <span className="lesson-footer__hint">
                    Время не ограничено.
                  </span>
                ) : null}
              </div>
              <div className="lesson-footer__actions">
                {saved?.feedback && current && !expired && !showMilestone && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setExplanationOpen(true);
                    }}
                  >
                    Почему?
                  </Button>
                )}
                {expired || session.finishedAt || !current ? (
                  <Button loading={finish.isPending} onClick={complete}>
                    Посмотреть итог
                  </Button>
                ) : saved ? (
                  <Button ref={advance} onClick={advanceQuestion}>
                    {nextLabel}
                    {!lastQuestion && (
                      <ArrowRight size={18} aria-hidden="true" />
                    )}
                  </Button>
                ) : retryAnswer ? (
                  <Button
                    loading={answerPending}
                    onClick={() => {
                      accept.send(retryAnswer);
                    }}
                  >
                    Повторить
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    form={formId}
                    loading={answerPending}
                    loadingLabel="Сохраняем…"
                    disabled={blocked || validId !== current.id}
                  >
                    Проверить ответ
                  </Button>
                )}
              </div>
              {((!saved && currentAttempt && accept.mutation.isError) ||
                finish.isError) && (
                <div className="lesson-save-error">
                  <LearnActionError
                    error={
                      finish.isError ? finish.error : accept.mutation.error
                    }
                  />
                </div>
              )}
            </div>
          </footer>
          {saved?.feedback && current && !expired && !showMilestone && (
            <SessionExplanation
              key={current.id}
              open={explanationOpen}
              onOpenChange={setExplanationOpen}
              receipt={saved}
              question={current}
            />
          )}
        </>
      }
    />
  );
}
