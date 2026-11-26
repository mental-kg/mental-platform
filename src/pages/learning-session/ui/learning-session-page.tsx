import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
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
import { LearnPassageView } from '@/features/learn-material';
import { ApiError } from '@/shared/api';
import { useFeedbackSounds } from '@/shared/lib/audio';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import { kindLabel, nextAnswer } from '../model/session-flow';
import { retrySameAnswer, useLearnAnswer } from '../model/use-learn-answer';
import { useSessionClock } from '../model/use-session-clock';
import { SessionFrame } from './session-frame';
import { SessionOutcome } from './session-outcome';
import { SessionFeedback, SessionQuestion } from './session-question';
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
        showStreak={showStreak}
        dismissStreak={() => {
          setShowStreak(false);
        }}
      />
    );
  }

  const saved = feedback?.sequence === session.sequence ? feedback : null;
  const current = saved
    ? session.questions.find((question) => question.id === saved.itemId)
    : session.questions.find(
        (question) => !session.answeredItemIds.includes(question.id),
      );
  const blocked =
    answerPending || finish.isPending || expired || Boolean(session.finishedAt);
  const retryAnswer = retrySameAnswer(accept.mutation.error)
    ? accept.mutation.variables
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

  const body =
    !current || expired || session.finishedAt ? (
      <section className="learn-ready-to-finish">
        <h2>
          {expired
            ? 'Время вышло'
            : session.finishedAt
              ? 'Занятие завершено'
              : 'Все ответы приняты'}
        </h2>
        {finish.isPending && <p role="status">Получаем итог…</p>}
      </section>
    ) : (
      <>
        {passage && <LearnPassageView key={passage.id} passage={passage} />}
        <SessionQuestion
          key={current.id}
          question={current}
          label={`${title} · ${current.topic}`}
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
      </>
    );

  return (
    <SessionFrame
      title={title}
      done={session.sequence}
      total={total}
      ms={ms}
      subject={subject}
      wide={Boolean(passage)}
      body={body}
      footer={
        <footer
          className="learn-session-footer answer-feedback-surface"
          data-answer-result={
            saved?.isCorrect == null
              ? undefined
              : saved.isCorrect
                ? 'correct'
                : 'incorrect'
          }
        >
          <div className="learn-session-footer__inner">
            <div>
              {saved && current && !expired && (
                <SessionFeedback question={current} receipt={saved} />
              )}
              {!saved && <LearnActionError error={accept.mutation.error} />}
              {finish.isError && <LearnActionError error={finish.error} />}
            </div>
            {expired || session.finishedAt || !current ? (
              <Button loading={finish.isPending} onClick={complete}>
                Посмотреть итог
              </Button>
            ) : saved ? (
              <Button
                ref={advance}
                onClick={() => {
                  if (
                    session.questions.every((question) =>
                      session.answeredItemIds.includes(question.id),
                    )
                  )
                    complete();
                  else setFeedback(null);
                }}
              >
                Дальше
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
                disabled={blocked || validId !== current.id}
              >
                Проверить
              </Button>
            )}
          </div>
        </footer>
      }
    />
  );
}
