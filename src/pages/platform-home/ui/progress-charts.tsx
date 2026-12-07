import { useState } from 'react';
import type { ProgressDay } from '@/entities/learning';
import { pluralRu } from '@/shared/lib/plural-ru';
import type { ScorePoint } from '../model/score-series';

const shortDate = new Intl.DateTimeFormat('ru-KG', {
  day: 'numeric',
  month: 'short',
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

function label(point: ScorePoint) {
  return (
    shortDate.format(new Date(point.at)) +
    ' · ' +
    variantLabel(point.variant) +
    ' · ' +
    scoreLabel(point.score)
  );
}

export function ProgressScoreChart({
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
    <figure className="progress-score-chart__figure">
      <svg
        className="progress-score-chart__chart"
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
              className="progress-score-chart__grid"
            />
            <text x={left - 7} y={y(tick) + 4} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        {target !== undefined && (
          <g aria-hidden="true" className="progress-score-chart__target">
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
            className="progress-score-chart__line"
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
              className="progress-score-chart__point"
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
              <circle
                r={9}
                className="progress-score-chart__focus"
                fill="none"
              />
              {point.variant === 'full' ? (
                <rect x={-5} y={-5} width={10} height={10} />
              ) : (
                <circle r={5} className="progress-score-chart__dot" />
              )}
            </g>
          </g>
        ))}
      </svg>
      <figcaption className="progress-score-chart__legend">
        <span>● Короткий пробник</span>
        <span>■ Полный пробник</span>
        {target !== undefined && (
          <span className="progress-score-chart__legend-target">
            ┄ Целевой балл
          </span>
        )}
      </figcaption>
      <p className="progress-score-chart__tip" role="status">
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

export function ProgressSparkline({
  values,
  label,
}: {
  values: number[];
  label: string;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values
    .map(
      (value, index) =>
        String(4 + (index / (values.length - 1)) * 96) +
        ',' +
        String(max === min ? 16 : 28 - ((value - min) / (max - min)) * 24),
    )
    .join(' ');
  return (
    <svg
      className="progress-sparkline"
      viewBox="0 0 104 32"
      role="img"
      aria-label={label}
    >
      <polyline points={points} />
    </svg>
  );
}

export function WeekChart({
  days,
  target,
  legacy,
}: {
  days: ProgressDay[];
  target: number;
  legacy: boolean;
}) {
  const [point, setPoint] = useState<string>();
  const today = days.find((day) => day.isToday) ?? days.at(-1);
  const chosen = days.find((day) => day.date === point) ?? today;
  const max = Math.max(target * 1.24, ...days.map((day) => day.minutes));
  const describe = (day: ProgressDay) =>
    day.label +
    ' · ' +
    shortDate.format(new Date(day.date + 'T00:00:00+06:00')) +
    ' · ' +
    String(day.minutes) +
    ' мин' +
    (legacy
      ? ''
      : ' · ' +
        String(day.tasks) +
        ' ' +
        pluralRu(day.tasks, ['ответ', 'ответа', 'ответов']));
  return (
    <figure className="progress-week-chart">
      <div
        className="progress-week-chart__plot"
        role="group"
        aria-label="Занятия по дням"
      >
        <div
          className="progress-week-chart__target"
          style={{ bottom: String((target / max) * 100) + '%' }}
          aria-hidden="true"
        />
        {days.map((day) => (
          <button
            type="button"
            key={day.date}
            className="progress-week-chart__column"
            data-today={day.isToday ?? false}
            data-met={day.minutes >= target}
            aria-current={day.isToday ? 'date' : undefined}
            aria-label={describe(day)}
            onPointerEnter={() => {
              setPoint(day.date);
            }}
            onPointerLeave={() => {
              setPoint(undefined);
            }}
            onFocus={() => {
              setPoint(day.date);
            }}
            onBlur={() => {
              setPoint(undefined);
            }}
            onClick={() => {
              setPoint(day.date);
            }}
          >
            <span
              className="progress-week-chart__bar"
              style={{ height: String((day.minutes / max) * 100) + '%' }}
              aria-hidden="true"
            />
            <span className="progress-week-chart__label" aria-hidden="true">
              {day.label}
            </span>
          </button>
        ))}
      </div>
      {chosen && <figcaption role="status">{describe(chosen)}</figcaption>}
    </figure>
  );
}
