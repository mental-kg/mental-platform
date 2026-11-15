import { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { accountHistoryOptions } from '@/entities/diagnostic';
import { learningGoalsOptions } from '@/entities/learning';
import { scoreGoalIllustration } from '@/shared/illustrations';
import { pluralRu } from '@/shared/lib/plural-ru';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import {
  scoreDifference,
  scoreSeries,
  type ScorePoint,
} from '../model/score-series';
import './goal-trend.css';

const shortDate = new Intl.DateTimeFormat('ru-KG', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Bishkek',
});
const bishkekDay = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short',
  timeZone: 'Asia/Bishkek',
});
const variantLabel = (variant: ScorePoint['variant']) =>
  variant === 'short'
    ? 'Короткий пробник'
    : variant === 'full'
      ? 'Полный пробник'
      : 'Пробник ОРТ';
const scoreLabel = (score: number) =>
  String(score) + ' ' + pluralRu(score, ['балл', 'балла', 'баллов']);

function examCountdown(
  examDate: string | null | undefined,
  serverNow: string | undefined,
) {
  if (!examDate || !serverNow) return null;
  const today = bishkekDay.format(new Date(serverNow));
  const days = Math.round(
    (Date.parse(examDate) - Date.parse(today)) / 86_400_000,
  );
  if (days === 0) return 'ОРТ сегодня';
  return days > 0
    ? 'До ОРТ ' + String(days) + ' ' + pluralRu(days, ['день', 'дня', 'дней'])
    : null;
}

function label(point: ScorePoint) {
  return (
    shortDate.format(new Date(point.at)) +
    ' · ' +
    variantLabel(point.variant) +
    ' · ' +
    scoreLabel(point.score)
  );
}

function TrendChart({
  points,
  target,
}: {
  points: ScorePoint[];
  target?: number | undefined;
}) {
  const [hover, setHover] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const chosen = points.find((point) => point.id === (focus ?? hover));
  const left = 42,
    right = 490,
    top = 12,
    bottom = 165;
  const x = (index: number) =>
    points.length === 1
      ? (left + right) / 2
      : left + ((right - left) * index) / (points.length - 1);
  const y = (score: number) => bottom - ((bottom - top) * score) / 245;
  const ticks = new Set([
    0,
    Math.floor((points.length - 1) / 2),
    points.length - 1,
  ]);
  return (
    <figure className="goal-trend__figure">
      <svg
        className="goal-trend__chart"
        viewBox="0 0 513 202"
        role="group"
        aria-label="Баллы завершённых пробников"
      >
        {[0, 60, 120, 180, 245].map((tick) => (
          <g key={tick} aria-hidden="true">
            <line
              x1={left}
              x2={right}
              y1={y(tick)}
              y2={y(tick)}
              className="goal-trend__grid"
            />
            <text x={left - 7} y={y(tick) + 4} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        {target !== undefined && (
          <g aria-hidden="true" className="goal-trend__target">
            <line
              x1={left}
              x2={right}
              y1={y(target)}
              y2={y(target)}
              strokeDasharray="5 5"
            />
            <path
              d={
                'M ' +
                String(right) +
                ' ' +
                String(y(target)) +
                ' v -9 l 10 3 -10 4'
              }
            />
          </g>
        )}
        {points.length > 1 && (
          <polyline
            points={points
              .map(
                (point, index) =>
                  String(x(index)) + ',' + String(y(point.score)),
              )
              .join(' ')}
            className="goal-trend__line"
            aria-hidden="true"
          />
        )}
        {points.map((point, index) => (
          <g key={point.id}>
            {ticks.has(index) && (
              <text
                x={x(index)}
                y={bottom + 20}
                textAnchor={
                  points.length === 1
                    ? 'middle'
                    : index === 0
                      ? 'start'
                      : index === points.length - 1
                        ? 'end'
                        : 'middle'
                }
                aria-hidden="true"
              >
                {shortDate.format(new Date(point.at))}
              </text>
            )}
            <g
              className="goal-trend__point"
              transform={
                'translate(' +
                String(x(index)) +
                ' ' +
                String(y(point.score)) +
                ')'
              }
              tabIndex={0}
              role="img"
              aria-label={label(point)}
              onPointerEnter={() => {
                setHover(point.id);
              }}
              onPointerLeave={() => {
                setHover(undefined);
              }}
              onFocus={() => {
                setFocus(point.id);
              }}
              onBlur={() => {
                setFocus(undefined);
              }}
            >
              <circle r={11} fill="transparent" />
              <circle r={9} className="goal-trend__focus" fill="none" />
              {point.variant === 'full' ? (
                <rect x={-5} y={-5} width={10} height={10} />
              ) : (
                <circle r={5} className="goal-trend__dot" />
              )}
            </g>
          </g>
        ))}
      </svg>
      <figcaption className="goal-trend__legend">
        <span>● Короткий пробник</span>
        <span>■ Полный пробник</span>
        {target !== undefined && (
          <span className="goal-trend__legend-target">┄ Целевой балл</span>
        )}
      </figcaption>
      <p className="goal-trend__tip" role="status">
        {chosen ? label(chosen) : ''}
      </p>
      <table className="sr-only">
        <caption>Баллы пробников по датам</caption>
        <thead>
          <tr>
            <th scope="col">Дата</th>
            <th scope="col">Пробник</th>
            <th scope="col">Балл</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.id}>
              <td>{shortDate.format(new Date(point.at))}</td>
              <td>{variantLabel(point.variant)}</td>
              <td>{point.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function GoalTrend() {
  const options = accountHistoryOptions();
  const history = useInfiniteQuery({
    ...options,
    queryKey: [...options.queryKey, 'scores'],
  });
  const goals = useQuery(learningGoalsOptions());
  const points = scoreSeries(
    history.data?.pages.flatMap((page) => page.items) ?? [],
  );
  const {
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = history;
  useEffect(() => {
    if (
      points.length < 20 &&
      hasNextPage &&
      !isFetchingNextPage &&
      !isFetchNextPageError
    )
      void fetchNextPage();
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    points.length,
  ]);
  const last = points.at(-1);
  const target = goals.data?.mainTargetScore ?? undefined;
  const delta = scoreDifference(points);
  const countdown = examCountdown(
    goals.data?.examDate,
    history.data?.pages[0]?.server_now,
  );

  return (
    <section className="goal-trend" aria-labelledby="goal-trend-title">
      <h2 id="goal-trend-title">Путь к цели</h2>
      {history.isPending ? (
        <LoadingState text="Загружаем баллы пробников…" />
      ) : !history.data ? (
        <ErrorState
          title="Не удалось загрузить баллы"
          error={history.error}
          onRetry={() => void history.refetch()}
        />
      ) : !last ? (
        <div className="goal-trend__empty">
          <img src={scoreGoalIllustration} alt="" width={144} height={108} />
          <p>Пройдите первый пробник, чтобы увидеть путь к цели.</p>
          <Button asChild>
            <Link to="/probniki">Пройти пробник</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="goal-trend__summary">
            <strong>{scoreLabel(last.score)}</strong>
            {delta !== null && (
              <span data-improvement={delta > 0}>
                {delta > 0 ? '+' : ''}
                {delta} с прошлого пробника
              </span>
            )}
          </div>
          <div className="goal-trend__meta">
            {target === undefined ? (
              <Link className="text-link" to="/progress" hash="learning-goals">
                Указать цель
              </Link>
            ) : (
              <span>
                Цель {target} ·{' '}
                {last.score >= target
                  ? 'цель достигнута'
                  : 'до цели ' + scoreLabel(target - last.score)}
              </span>
            )}
            {countdown && <span>{countdown}</span>}
          </div>
          <TrendChart points={points} target={target} />
          {points.length === 1 && (
            <p>Пройдите ещё один пробник, чтобы увидеть динамику.</p>
          )}
          {isFetchNextPageError && (
            <Button variant="outline" onClick={() => void fetchNextPage()}>
              Загрузить предыдущие баллы
            </Button>
          )}
        </>
      )}
      <p className="goal-trend__note">
        Баллы пробников показывают тренировочную оценку. Официальный результат
        сообщает ОРТ.
      </p>
    </section>
  );
}
