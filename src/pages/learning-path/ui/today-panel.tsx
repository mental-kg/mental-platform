import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  learnDiagnosticOptions,
  learnForecastOptions,
  learnTodayOptions,
  useMistakeSummary,
  type LearnForecast,
  type LearnMe,
  type LearnPath,
} from '@/entities/learning-path';
import {
  formatMainTargetScore,
  learningGoalsOptions,
} from '@/entities/learning';
import { LearnStartButton } from '@/features/learn-activity';
import { pluralRu } from '@/shared/lib/plural-ru';
import {
  lowForecast,
  mistakeSummary,
  scoreLimit,
  scorePercent,
} from '../model/rail';
import { RailIcon } from './rail-icon';
import { TodayPlan } from './today-plan';
import './path-rail.css';

const day = (n: number) => pluralRu(n, ['день', 'дня', 'дней']);
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function ExamCountdown({ me }: { me: LearnMe }) {
  const [open, setOpen] = useState(false),
    anchor = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    popover = useRef<HTMLDivElement>(null),
    id = useId();
  const goals = useQuery({ ...learningGoalsOptions(), enabled: open });
  useEffect(() => {
    if (!open) return;
    popover.current?.focus({ preventScroll: true });
    function dismiss() {
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !anchor.current?.contains(e.target))
        dismiss();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismiss();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const n = me.daysUntilExam;
  if (n === null || n < 0) return null;
  return (
    <div
      className="rail-exam"
      ref={anchor}
      onBlur={(e) => {
        if (
          e.relatedTarget instanceof Node &&
          !e.currentTarget.contains(e.relatedTarget)
        )
          setOpen(false);
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        onClick={() => {
          setOpen(!open);
        }}
        aria-label={'До ОРТ ' + String(n) + ' ' + day(n)}
      >
        <RailIcon name="calendar" />
        {n} <small>{day(n)}</small>
      </button>
      {open && (
        <div
          className="rail-countdown"
          role="dialog"
          aria-label="До ОРТ"
          tabIndex={-1}
          ref={popover}
          id={id}
        >
          <strong>
            {n === 0 ? 'ОРТ сегодня' : 'ОРТ через ' + String(n) + ' ' + day(n)}
          </strong>
          <p>
            {goals.data?.examDate
              ? dateFormat.format(
                  new Date(goals.data.examDate + 'T00:00:00Z'),
                ) + ' · '
              : ''}
            Около {goals.data?.dailyMinutes ?? 30} мин в день
          </p>
          <Link
            to="/progress"
            hash="learning-goals"
            onClick={() => {
              setOpen(false);
            }}
          >
            Изменить цель
          </Link>
        </div>
      )}
    </div>
  );
}
function CardState({
  title,
  loading,
  retry,
}: {
  title: string;
  loading: boolean;
  retry: () => void;
}) {
  return (
    <section className="rail-card rail-state" aria-busy={loading}>
      <header>
        <h2>{title}</h2>
      </header>
      {loading ? (
        <div role="status">
          <span className="sr-only">Загружаем данные</span>
          <i />
          <i />
        </div>
      ) : (
        <>
          <p>Не удалось загрузить данные.</p>
          <button type="button" className="rail-text-button" onClick={retry}>
            Повторить
          </button>
        </>
      )}
    </section>
  );
}
function ForecastCard({
  data,
  paths,
  goal,
  goalLabel,
  offerDiagnostic,
}: {
  data: LearnForecast;
  paths: readonly LearnPath[];
  goal: number | null | undefined;
  goalLabel?: string | null;
  offerDiagnostic: boolean;
}) {
  const { lower, upper } = data.estimate,
    low = lowForecast(lower, upper);
  const units = paths.flatMap((path) =>
    path.sections.flatMap((section) =>
      section.units.map((unit) => ({ unit, subject: path.subject.slug })),
    ),
  );
  const focus = [...new Set(data.focusUnits)].slice(0, 3).flatMap((slug) => {
    const found = units.find((entry) => entry.unit.slug === slug);
    return found ? [found] : [];
  });
  const range = String(lower) + '–' + String(upper);
  return (
    <section className="rail-card">
      <header>
        <h2>Прогноз балла</h2>
        <span>приблизительно</span>
      </header>
      <div className="rail-score">
        <b>{low ? '—' : range}</b>
        {!low && <small>из {scoreLimit}</small>}
      </div>
      <div
        role="img"
        aria-label={
          low
            ? 'Пока мало данных для прогноза'
            : 'Прогноз ' +
              range +
              ' из 245' +
              (goal == null ? '' : ', цель ' + (goalLabel ?? String(goal)))
        }
      >
        <div className="rail-range">
          {!low && (
            <i
              style={{
                left:
                  'min(' + String(scorePercent(lower)) + '%, calc(100% - 8px))',
                width:
                  'min(100%, max(8px, ' +
                  String(scorePercent(upper - lower)) +
                  '%))',
              }}
            />
          )}
          {!low && goal != null && (
            <b style={{ left: String(scorePercent(goal)) + '%' }} />
          )}
        </div>
        {!low && (
          <div className="rail-ticks">
            <span>0</span>
            {goal != null && (
              <span
                style={{
                  left:
                    'clamp(34px, ' +
                    String(scorePercent(goal)) +
                    '%, calc(100% - 50px))',
                }}
              >
                цель {goalLabel ?? goal}
              </span>
            )}
            <span>245</span>
          </div>
        )}
      </div>
      {low ? (
        <>
          <p className="rail-note">
            {offerDiagnostic
              ? 'Пока мало данных. Пройди диагностику, чтобы получить прогноз.'
              : 'Реши ещё несколько заданий, чтобы уточнить прогноз.'}
          </p>
          {offerDiagnostic && (
            <Link
              className="rail-button rail-button--wide"
              to="/path/diagnostic"
            >
              Пройти диагностику
            </Link>
          )}
        </>
      ) : (
        focus.length > 0 && (
          <>
            <h3>Больше всего даст</h3>
            <ul className="rail-focus">
              {focus.map(({ unit, subject }) => (
                <li key={unit.slug}>
                  <Link
                    to="/path"
                    search={{ subject, unit: unit.slug }}
                    resetScroll={false}
                  >
                    <span
                      className="rail-unit"
                      style={
                        {
                          '--rail-unit-color': unit.color.main,
                        } as CSSProperties
                      }
                    >
                      {unit.number}
                    </span>
                    {unit.title}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )
      )}
    </section>
  );
}
export function TodayPanel({ paths }: { paths: readonly LearnPath[] }) {
  const plan = useQuery(learnTodayOptions()),
    forecast = useQuery(learnForecastOptions()),
    mistakes = useMistakeSummary(),
    diagnostic = useQuery(learnDiagnosticOptions()),
    goals = useQuery(learningGoalsOptions());
  const offerDiagnostic = diagnostic.data === null;
  const goal = goals.data?.mainTargetScore;
  const goalLabel = goals.data
    ? formatMainTargetScore(goals.data)
    : goal === null || goal === undefined
      ? null
      : String(goal);
  const summary = mistakes.summary
    ? { count: mistakes.summary.due, labels: [] }
    : mistakes.legacy.data && mistakeSummary(mistakes.legacy.data, paths);
  return (
    <div className="path-rail-cards">
      {plan.data ? (
        <TodayPlan
          plan={plan.data}
          paths={paths}
          offerDiagnostic={offerDiagnostic}
        />
      ) : (
        <CardState
          title="Сегодня в плане"
          loading={plan.isPending}
          retry={() => void plan.refetch()}
        />
      )}
      {forecast.data ? (
        <ForecastCard
          data={forecast.data}
          goal={goal}
          goalLabel={goalLabel}
          paths={paths}
          offerDiagnostic={offerDiagnostic}
        />
      ) : (
        <CardState
          title="Прогноз балла"
          loading={forecast.isPending}
          retry={() => void forecast.refetch()}
        />
      )}
      {summary ? (
        <section className="rail-card rail-mistakes">
          <RailIcon name={summary.count ? 'mistakes' : 'mistakes-empty'} />
          <div>
            <h2>
              {summary.count
                ? 'Мои ошибки · ' + String(summary.count)
                : 'Ошибок нет'}
            </h2>
            {summary.count > 0 && summary.labels.length > 0 && (
              <p>{summary.labels.join(' · ')}</p>
            )}
          </div>
          {summary.count > 0 && (
            <LearnStartButton
              action={
                mistakes.summary
                  ? { kind: 'mistake-review', scope: { kind: 'due' } }
                  : { kind: 'mistakes' }
              }
              className="rail-button"
              variant="outline"
            >
              Разобрать
            </LearnStartButton>
          )}
        </section>
      ) : (
        <CardState
          title="Мои ошибки"
          loading={mistakes.current.isPending || mistakes.legacy.isFetching}
          retry={() => void mistakes.current.refetch()}
        />
      )}
    </div>
  );
}
