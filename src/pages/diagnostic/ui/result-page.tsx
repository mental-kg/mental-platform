import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { diagnosticApi, diagnosticError } from '@/entities/diagnostic';
import { sessionOptions } from '@/entities/session';
import { useMistakeSummary } from '@/entities/learning-path';
import {
  bankSectionsOptions,
  formatMainTargetScore,
  learningGoalsOptions,
} from '@/entities/learning';
import { subscriptionOptions } from '@/entities/subscription';
import { queueStreakReplay, StreakCelebration } from '@/features/streak';
import { LearnStartButton } from '@/features/learn-activity';
import type { StreakChange } from '@/shared/lib/streak-change';
import { env } from '@/shared/config';
import { scoreGoalIllustration } from '@/shared/illustrations';
import { track } from '@/shared/lib/analytics';
import { pluralRu } from '@/shared/lib/plural-ru';
import { Button, ErrorState, Progress } from '@/shared/ui';
import './diagnostic.css';
import { MikiCompanion } from '@/shared/ui/miki';
import { DiagnosticTransitionScreen } from './transition-screen';
import { ResultReviews } from './result-reviews';
import { examStreakKey } from '../model/streak-receipt';

function GoalPath({
  points,
  target,
  targetLabel,
  signedIn,
}: {
  points: number;
  target?: number | undefined;
  targetLabel?: string | null | undefined;
  signedIn: boolean;
}) {
  const gap = Math.max(0, (target ?? points) - points);
  const isRange = Boolean(targetLabel && targetLabel !== String(target));
  const displayedTarget = isRange ? targetLabel + ' баллов' : String(target);
  return (
    <section
      className="diagnostic-goal"
      aria-labelledby="diagnostic-goal-title"
    >
      <img src={scoreGoalIllustration} width={100} height={75} alt="" />
      <div>
        <h2 id="diagnostic-goal-title">Путь к цели</h2>
        {target !== undefined ? (
          <>
            <p>
              <strong>Сейчас {points}</strong> → цель {displayedTarget}
            </p>
            <p>
              {gap === 0
                ? 'Вы достигли целевого балла на пробнике.'
                : (isRange ? 'До верхней границы цели ' : 'До цели ') +
                  String(gap) +
                  ' ' +
                  pluralRu(gap, ['балл', 'балла', 'баллов'])}
            </p>
            <div
              className="diagnostic-goal__track"
              aria-hidden="true"
              style={
                {
                  '--current-score':
                    String((Math.min(245, points) / 245) * 100) + '%',
                  '--target-score': String((target / 245) * 100) + '%',
                } as CSSProperties
              }
            >
              <span />
              <i />
            </div>
          </>
        ) : signedIn ? (
          <>
            <p>Укажите целевой балл, и мы покажем, сколько осталось.</p>
            <Link to="/progress" hash="learning-goals" className="text-link">
              Указать цель
            </Link>
          </>
        ) : (
          <p>Получите план подготовки по слабым разделам.</p>
        )}
      </div>
    </section>
  );
}

export function DiagnosticResultPage({ attemptId }: { attemptId: string }) {
  const [revealedAttemptId, setRevealedAttemptId] = useState<string | null>(
    null,
  );
  const session = useQuery(sessionOptions());
  const signedIn = Boolean(session.data);
  const client = useQueryClient();
  const streak = useQuery<StreakChange | null>({
    queryKey: examStreakKey(attemptId),
    queryFn: skipToken,
  });
  const subscription = useQuery({
    ...subscriptionOptions(),
    enabled: signedIn,
  });
  const goals = useQuery({ ...learningGoalsOptions(), enabled: signedIn });
  const bank = useQuery(bankSectionsOptions());
  const reported = useRef<string | undefined>(undefined);
  const result = useQuery({
    queryKey: ['diagnostic', attemptId, 'result'],
    queryFn: ({ signal }) => diagnosticApi.result(attemptId, signal),
    retry: false,
  });
  const review = useMistakeSummary(
    signedIn && (result.data?.summary.incorrect ?? 0) > 0,
  );
  const reviewCount = signedIn ? (review.summary?.mockDue[attemptId] ?? 0) : 0;
  const snapshot = useQuery({
    queryKey: ['diagnostic', attemptId, 'result-source'],
    queryFn: ({ signal }) => diagnosticApi.snapshot(attemptId, signal),
    enabled: result.isSuccess,
    retry: false,
  });
  const points = result.data?.score.points;
  const variant = snapshot.data?.variant;
  const consultation = new URL(env.consultationUrl);
  consultation.searchParams.delete('attempt');
  if (
    !signedIn &&
    snapshot.data?.status === 'completed' &&
    variant === 'short'
  ) {
    consultation.searchParams.set('attempt', attemptId);
  }

  useEffect(() => {
    if (
      points === undefined ||
      snapshot.isPending ||
      reported.current === attemptId
    )
      return;
    reported.current = attemptId;
    track('diagnostic_finish', variant ? { variant } : undefined, points);
  }, [points, attemptId, snapshot.isPending, variant]);
  useEffect(() => {
    if (!result.isSuccess) return;
    const timer = window.setTimeout(() => {
      setRevealedAttemptId(attemptId);
    }, 320);
    return () => {
      window.clearTimeout(timer);
    };
  }, [attemptId, result.isSuccess, result.dataUpdatedAt]);
  const transition = (
    <DiagnosticTransitionScreen
      active={
        result.isPending ||
        (result.isSuccess && revealedAttemptId !== attemptId)
      }
      result
    />
  );
  if (result.isPending) return transition;
  if (result.isError)
    return (
      <>
        {transition}
        <ErrorState
          error={diagnosticError(result.error)}
          onRetry={() => {
            setRevealedAttemptId(null);
            void result.refetch();
          }}
          recovery={
            <Link to="/ort/exam/$attemptId" params={{ attemptId }}>
              Вернуться к попытке
            </Link>
          }
        />
      </>
    );
  const { score, summary, sections, skills_preview: skills } = result.data;
  const priorities = [...sections]
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
    .slice(0, 2);
  return (
    <>
      {transition}
      {signedIn && revealedAttemptId === attemptId && streak.data && (
        <StreakCelebration
          change={streak.data}
          onContinue={() => {
            if (streak.data) queueStreakReplay(client, streak.data);
            client.setQueryData(examStreakKey(attemptId), null);
          }}
        />
      )}
      <div
        className="diagnostic diagnostic-result"
        data-revealed={revealedAttemptId === attemptId}
        aria-hidden={revealedAttemptId !== attemptId}
        inert={revealedAttemptId !== attemptId}
      >
        <MikiCompanion
          className="miki-result"
          size={160}
          decorative
          reaction={{
            id: attemptId,
            state:
              summary.total > 0 && summary.correct / summary.total >= 0.8
                ? 'celebrate'
                : 'hello',
          }}
        />
        <header className="diagnostic-heading">
          <h1>Ваш результат пробника</h1>
          <p>Теперь понятнее, что уже получается и с чего начать подготовку.</p>
        </header>
        <section
          className="diagnostic-result-summary"
          aria-label="Итог пробника"
        >
          <div>
            <h2>
              {score.points}
              <span> из {score.maximum_points}</span>
            </h2>
            <p>{score.disclaimer}</p>
          </div>
          <dl>
            <div>
              <dt>Верно</dt>
              <dd>{summary.correct}</dd>
            </div>
            <div>
              <dt>Ошибки</dt>
              <dd>{summary.incorrect}</dd>
            </div>
            <div>
              <dt>Пропущено</dt>
              <dd>{summary.skipped}</dd>
            </div>
          </dl>
        </section>
        {reviewCount > 0 && (
          <LearnStartButton
            variant="outline"
            action={{
              kind: 'mistake-review',
              scope: { kind: 'mock', attemptId },
            }}
          >
            Разобрать ошибки пробника ({reviewCount}){' '}
            <ArrowRight size={18} aria-hidden="true" />
          </LearnStartButton>
        )}
        <GoalPath
          points={score.points}
          target={
            score.maximum_points === 245
              ? (goals.data?.mainTargetScore ?? undefined)
              : undefined
          }
          targetLabel={
            score.maximum_points === 245 && goals.data
              ? formatMainTargetScore(goals.data)
              : undefined
          }
          signedIn={signedIn}
        />
        <div className="diagnostic-result-layout">
          <section>
            <h2>По разделам</h2>
            <p>Доля верных ответов в этой попытке.</p>
            <div className="diagnostic-section-results">
              {sections.map((section) => (
                <div key={section.section_id}>
                  <div>
                    <h3>{section.title}</h3>
                    <span>
                      {section.correct} / {section.total}
                    </span>
                  </div>
                  <Progress
                    value={section.correct}
                    max={section.total}
                    label={section.title}
                  />
                </div>
              ))}
            </div>
          </section>
          <aside className="diagnostic-next">
            <h2>С чего начать</h2>
            <p>
              {summary.correct === summary.total
                ? 'Все ответы верные. Продолжайте практиковаться, чтобы закрепить результат.'
                : summary.correct === 0 && summary.incorrect === 0
                  ? 'Без ответов нельзя оценить знания. Пройдите пробник ещё раз, когда будете готовы.'
                  : 'В этих разделах меньше верных ответов. Пропуски тоже влияют на результат. Начните с проверки этих тем.'}
            </p>
            {summary.correct !== summary.total &&
              summary.correct + summary.incorrect > 0 && (
                <ul>
                  {priorities.map((section) => (
                    <li key={section.section_id}>
                      {bank.data?.some(
                        (entry) =>
                          entry.section === section.section_id &&
                          entry.count > 0,
                      ) ? (
                        <Link to="/library">{section.title}</Link>
                      ) : (
                        section.title
                      )}
                    </li>
                  ))}
                </ul>
              )}
            {session.isSuccess &&
              (signedIn ? (
                subscription.isPending ? (
                  <p role="status">Проверяем подписку…</p>
                ) : subscription.data?.isActive ? (
                  <Link
                    to="/path"
                    onClick={() => {
                      track('result_cta_click', { placement: 'plan' });
                    }}
                    className="ui-button ui-button-primary"
                  >
                    Начать занятия по плану{' '}
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                ) : (
                  <Link
                    to="/premium"
                    onClick={() => {
                      track('result_cta_click', { placement: 'premium' });
                    }}
                    className="ui-button ui-button-primary"
                  >
                    Открыть план с Pro{' '}
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                )
              ) : snapshot.isPending ? (
                <p role="status">Загружаем данные пробника…</p>
              ) : snapshot.isError ? (
                <Button onClick={() => void snapshot.refetch()}>
                  Повторить загрузку пробника
                </Button>
              ) : (
                <a
                  href={consultation.href}
                  onClick={() => {
                    track('result_cta_click', { placement: 'consultation' });
                  }}
                  className="ui-button ui-button-primary"
                >
                  Получить план подготовки{' '}
                  <ArrowRight size={18} aria-hidden="true" />
                </a>
              ))}
            <Link
              to={signedIn ? '/probniki' : '/ort'}
              className="ui-button ui-button-ghost"
            >
              Пройти ещё раз <ArrowRight size={18} aria-hidden="true" />
            </Link>
            {session.data === null && (
              <Link to="/login" className="ui-button ui-button-ghost">
                Войти в платформу <ArrowRight size={18} />
              </Link>
            )}
          </aside>
        </div>
        {skills.length > 0 && (
          <section className="diagnostic-skills">
            <h2>Темы из вашего пробника</h2>
            <ul>
              {skills.map((skill, i) => (
                <li key={`${skill.topic}:${String(i)}`}>
                  <span>{skill.topic}</span>
                  <span>
                    {skill.correct} из {skill.total} верно
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <ResultReviews attemptId={attemptId} signedIn={signedIn} />
        <p className="diagnostic-note">
          Это тренировочная оценка по заданиям пробника. Она не заменяет
          результат официального ОРТ.
        </p>
      </div>
    </>
  );
}
