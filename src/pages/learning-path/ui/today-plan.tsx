import { useEffect, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  type LearnPlan,
  type LearnPath,
  type LearnPlanItem,
} from '@/entities/learning-path';
import {
  LearnStartButton,
  learnPlanBeforeFinishKey,
} from '@/features/learn-activity';
import { RailIcon } from './rail-icon';
import {
  newlyDone,
  planInfo,
  plannedMinutes,
  planRows,
  reasonLabels,
} from '../model/rail';

function PlanRow({
  item,
  current,
  paths,
}: {
  item: LearnPlanItem;
  current: boolean;
  paths: readonly LearnPath[];
}) {
  const { icon, title, action } = planInfo(item, paths);
  const done = item.status === 'done';
  const meta = [
    reasonLabels[item.reasonCode ?? ''],
    String(item.minutes) + ' мин',
  ]
    .filter(Boolean)
    .join(' · ');
  const caption = (
    <>
      <RailIcon name={icon} />
      <span>
        <strong>{title}</strong>
        <small>{meta}</small>
      </span>
    </>
  );
  const mark = <RailIcon name={done ? 'check' : 'chevron'} />;
  const hasUnit =
    item.kind === 'unit_step' && item.unitSlug && item.subjectSlug;
  const cta = item.step === 'entry' ? 'Начать' : 'Продолжить';
  return (
    <li
      className="rail-row"
      data-key={item.key}
      data-done={done}
      data-current={current}
    >
      {done ? (
        <div className="rail-row__main">
          {caption}
          <span className="rail-row__end">
            {mark}
            <span className="sr-only">Выполнено</span>
          </span>
        </div>
      ) : hasUnit && item.unitSlug && item.subjectSlug ? (
        <>
          <Link
            to="/path"
            search={{ subject: item.subjectSlug, unit: item.unitSlug }}
            resetScroll={false}
            className="rail-row__main"
          >
            {caption}
            {!current && mark}
          </Link>
          {current && action && (
            <LearnStartButton
              className="rail-button rail-button--primary"
              action={action}
            >
              {cta}
            </LearnStartButton>
          )}
        </>
      ) : item.kind === 'mock' ? (
        <Link to="/probniki" className="rail-row__main">
          {caption}
          {mark}
        </Link>
      ) : action ? (
        <LearnStartButton
          className="rail-row__main"
          variant="ghost"
          action={action}
        >
          {caption}
          {current ? <span className="rail-inline-cta">Начать</span> : mark}
        </LearnStartButton>
      ) : (
        <div className="rail-row__main">{caption}</div>
      )}
    </li>
  );
}

export function TodayPlan({
  plan,
  paths,
  offerDiagnostic,
}: {
  plan: LearnPlan;
  paths: readonly LearnPath[];
  offerDiagnostic: boolean;
}) {
  const rows = planRows(plan.items),
    pending = rows.find((i) => i.status === 'pending'),
    done = rows.length > 0 && !pending;
  const minutes = plannedMinutes(plan),
    client = useQueryClient(),
    root = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = client.getQueryData<LearnPlan>(learnPlanBeforeFinishKey);
    if (!previous || !root.current) return;
    client.removeQueries({ queryKey: learnPlanBeforeFinishKey, exact: true });
    if (
      previous.day !== plan.day ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const keys = new Set(newlyDone(previous, plan));
    for (const row of root.current.querySelectorAll<HTMLElement>('[data-key]'))
      if (keys.has(row.dataset.key ?? '')) row.classList.add('rail-just-done');
    const prior = plannedMinutes(previous);
    if (minutes > prior && minutes > 0)
      root.current
        .querySelector('.rail-line > i')
        ?.animate(
          [
            { transform: 'scaleX(' + String(prior / minutes) + ')' },
            { transform: 'scaleX(1)' },
          ],
          { duration: 500, easing: 'ease-out' },
        );
  }, [client, plan, minutes]);
  const figure = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = figure.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let visible = false;
    function update() {
      el?.toggleAttribute('data-playing', visible && !document.hidden);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      update();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [done]);
  return (
    <section ref={root} className="rail-card">
      <header>
        <h2>Сегодня в плане</h2>
        {rows.length > 0 && (
          <span className={done ? 'rail-success' : ''}>
            {done
              ? 'Цель выполнена'
              : String(minutes) + ' из ' + String(plan.plannedMinutes) + ' мин'}
          </span>
        )}
      </header>
      {rows.length > 0 && plan.plannedMinutes > 0 && (
        <div
          className="rail-line"
          role="progressbar"
          aria-label="Выполнение плана на день"
          aria-valuemin={0}
          aria-valuemax={plan.plannedMinutes}
          aria-valuenow={minutes}
          aria-valuetext={
            String(minutes) + ' из ' + String(plan.plannedMinutes) + ' минут'
          }
          data-done={done}
        >
          <i
            style={{
              width: String((minutes / plan.plannedMinutes) * 100) + '%',
            }}
          />
        </div>
      )}
      {done ? (
        <div className="rail-plan-done" ref={figure}>
          <RailIcon name="plan-done" />
          <p>Всё по плану на сегодня. Завтра — новый план.</p>
          <LearnStartButton
            action={{ kind: 'warmup' }}
            variant="ghost"
            className="rail-text-button"
          >
            Ещё 5 минут разминки
          </LearnStartButton>
        </div>
      ) : rows.length > 0 ? (
        <ul className="rail-list">
          {rows.map((item) => (
            <PlanRow
              key={item.key}
              item={item}
              current={pending === item}
              paths={paths}
            />
          ))}
        </ul>
      ) : offerDiagnostic ? (
        <div className="rail-plan-empty">
          <RailIcon name="badge-diagnostic" />
          <p>Пройди диагностику, чтобы получить план занятий.</p>
          <Link className="rail-button" to="/path/diagnostic">
            Пройти диагностику
          </Link>
        </div>
      ) : (
        <p className="rail-note">Сегодня запланированных шагов нет.</p>
      )}
      {plan.outlook && (
        <p className="rail-note">
          {plan.outlook}{' '}
          <Link to="/progress" hash="learning-goals">
            Настроить цель
          </Link>
        </p>
      )}
    </section>
  );
}
