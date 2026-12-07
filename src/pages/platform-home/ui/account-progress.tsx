import { useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { accountHistoryOptions } from '@/entities/diagnostic';
import {
  formatMainTargetScore,
  learningGoalsOptions,
  learningProgressOptions,
  progressOverviewOptions,
  type ProgressOverview,
} from '@/entities/learning';
import { learnForecastOptions } from '@/entities/learning-path';
import { StreakChip } from '@/features/streak';
import { ApiError } from '@/shared/api';
import { ErrorState, Skeleton } from '@/shared/ui';
import { legacyOverview, type ProgressView } from '../model/progress-view';
import { scoreSeries } from '../model/score-series';
import { ProgressGoalDialog } from './account-goals';
import { WeekChart } from './progress-charts';
import {
  ProgressMocksCard,
  ProgressSessionsCard,
} from './progress-history-cards';
import {
  ForecastCard,
  PaceCard,
  SectionsCard,
  TopicsCard,
  WeakTopicsCard,
} from './progress-learning-cards';
import './account-progress.css';

function ActivityCard({
  week,
  legacy,
}: {
  week: ProgressOverview['week'];
  legacy: boolean;
}) {
  const minutes = week.days.reduce((sum, day) => sum + day.minutes, 0);
  const today = week.days.find((day) => day.isToday);
  const accuracy = week.accuracy;
  return (
    <section
      className="progress-card progress-activity"
      aria-labelledby="progress-activity-title"
    >
      <header className="progress-card__heading">
        <h2 id="progress-activity-title">Последние 7 дней</h2>
        <StreakChip />
      </header>
      {week.days.length > 0 ? (
        <>
          <p className="progress-activity__minutes">
            <strong>{minutes}</strong> мин за неделю
          </p>
          <p className="progress-activity__plan">
            Сегодня{' '}
            <strong>
              {today?.minutes ?? 0} из {week.goalMinutesPerDay} мин
            </strong>
          </p>
          {accuracy && (
            <p className="progress-activity__plan">
              Точность за 7 дней{' '}
              {accuracy.percent === null ? (
                'Пока нет ответов'
              ) : (
                <strong>
                  {accuracy.percent}% · {accuracy.correct} из {accuracy.total}
                </strong>
              )}
            </p>
          )}
          <WeekChart
            days={week.days}
            target={week.goalMinutesPerDay}
            legacy={legacy}
          />
        </>
      ) : (
        <p className="progress-empty-line">
          Активность за неделю пока недоступна.
        </p>
      )}
    </section>
  );
}

function Dashboard({
  data,
  legacy,
  mocksLoading,
  mocksError,
  retryMocks,
}: {
  data: ProgressView;
  legacy: boolean;
  mocksLoading?: boolean | undefined;
  mocksError?: unknown;
  retryMocks?: (() => void) | undefined;
}) {
  const goals = useQuery(learningGoalsOptions());
  const targetLabel = goals.data
    ? formatMainTargetScore(goals.data)
    : data.forecast.goal === null
      ? null
      : String(data.forecast.goal);
  return (
    <div className="account-platform progress-dashboard">
      <header className="progress-page-heading">
        <h1>Мой прогресс</h1>
        <ProgressGoalDialog legacy={legacy} />
      </header>
      <div className="progress-dashboard__grid">
        <ForecastCard forecast={data.forecast} goalLabel={targetLabel} />
        <ActivityCard week={data.week} legacy={legacy} />
        <SectionsCard sections={data.sections} />
        <WeakTopicsCard
          topics={data.weakTopics}
          hasAnswers={data.sections.some((section) => section.answered > 0)}
        />
        {data.insight && (
          <section
            className="progress-card progress-insight"
            aria-labelledby="progress-insight-title"
          >
            <header className="progress-card__heading">
              <h2 id="progress-insight-title">Итоги недели</h2>
            </header>
            <dl>
              <div>
                <dt>Получилось</dt>
                <dd>{data.insight.good}</dd>
              </div>
              <div>
                <dt>Стоит подтянуть</dt>
                <dd>{data.insight.weak}</dd>
              </div>
              <div>
                <dt>Что дальше</dt>
                <dd>{data.insight.plan}</dd>
              </div>
            </dl>
          </section>
        )}
        <TopicsCard topics={data.topics} />
        <PaceCard sections={data.sections} />
        <ProgressMocksCard
          mocks={data.mocks}
          target={data.forecast.goal}
          loading={mocksLoading}
          error={mocksError}
          retry={retryMocks}
        />
        <ProgressSessionsCard recent={data.recent} legacy={legacy} />
      </div>
    </div>
  );
}

function LegacyProgress() {
  const progress = useQuery(learningProgressOptions());
  const goals = useQuery(learningGoalsOptions());
  const forecast = useQuery(learnForecastOptions());
  const exams = useInfiniteQuery(accountHistoryOptions());
  const attempts = exams.data?.pages.flatMap((page) => page.items) ?? [];
  const points = scoreSeries(attempts).length;
  const {
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = exams;
  useEffect(() => {
    if (
      points < 20 &&
      hasNextPage &&
      !isFetchingNextPage &&
      !isFetchNextPageError
    )
      void fetchNextPage();
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    points,
  ]);
  const data = legacyOverview({
    progress: progress.data,
    goals: goals.data,
    forecast: forecast.data,
    attempts,
    serverNow: exams.data?.pages[0]?.server_now,
  });
  return (
    <Dashboard
      data={data}
      legacy
      mocksLoading={exams.isPending}
      mocksError={!exams.data && exams.error}
      retryMocks={() => void exams.refetch()}
    />
  );
}

export function AccountProgress() {
  const result = useQuery(progressOverviewOptions());
  if (result.data) return <Dashboard data={result.data} legacy={false} />;
  if (result.error instanceof ApiError && result.error.status === 404)
    return <LegacyProgress />;
  return (
    <div className="account-platform progress-dashboard">
      <header className="progress-page-heading">
        <h1>Мой прогресс</h1>
      </header>
      {result.isPending ? (
        <div
          className="progress-dashboard__grid"
          role="status"
          aria-busy="true"
        >
          <span className="sr-only">Загружаем прогресс…</span>
          <Skeleton className="progress-placeholder progress-forecast" />
          <Skeleton className="progress-placeholder progress-activity" />
          <Skeleton className="progress-placeholder progress-sections" />
          <Skeleton className="progress-placeholder progress-weak-topics" />
        </div>
      ) : (
        <ErrorState
          title="Не удалось загрузить прогресс"
          error={result.error}
          onRetry={() => void result.refetch()}
        />
      )}
    </div>
  );
}
