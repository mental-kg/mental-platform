import { Link } from '@tanstack/react-router';
import { CalendarDays, Check, Flame, Zap } from 'lucide-react';
import { pluralRu } from '@/shared/lib/plural-ru';
import {
  learnSubjectFromSlug,
  type LearnForecast,
  type LearnMe,
  type LearnPath,
  type LearnPlan,
  type LearnPlanItem,
} from '@/entities/learning-path';
import { LearnStartButton } from '@/features/learn-activity';
import { Button } from '@/shared/ui';
import { stepLabels } from '../model/path-layout';

const day = (n: number) => pluralRu(n, ['день', 'дня', 'дней']);

export function LearnStats({ me }: { me: LearnMe }) {
  return (
    <div className="learn-stats" role="group" aria-label="Учебные показатели">
      <span className="learn-stat" title="Текущая серия">
        <Flame size={17} aria-hidden="true" /> {me.streak.current}{' '}
        {day(me.streak.current)}
      </span>
      <span className="learn-stat">
        <Zap size={16} aria-hidden="true" /> {me.xp}{' '}
        {pluralRu(me.xp, ['очко', 'очка', 'очков'])}
      </span>
      {me.daysUntilExam !== null && me.daysUntilExam >= 0 && (
        <span className="learn-stat learn-stat--exam">
          <CalendarDays size={16} aria-hidden="true" /> До ОРТ{' '}
          {me.daysUntilExam} {day(me.daysUntilExam)}
        </span>
      )}
    </div>
  );
}

function planTitle(item: LearnPlanItem, paths: readonly LearnPath[]) {
  if (item.kind === 'review_mix') return 'Разминка: повторы и ошибки';
  if (item.kind === 'mock') return 'Пробный ОРТ';
  const path = paths.find((entry) => entry.subject.slug === item.subjectSlug);
  const section = path?.sections.find(
    (entry) => entry.slug === item.sectionSlug,
  );
  if (item.kind === 'section_test') return section?.title ?? 'Тест секции';
  const unit =
    section?.units.find((entry) => entry.slug === item.unitSlug) ??
    path?.sections
      .flatMap((entry) => entry.units)
      .find((entry) => entry.slug === item.unitSlug);
  if (item.kind === 'base_check')
    return unit ? `Основы · ${unit.title}` : 'Проверка основ';
  return (
    unit?.title ??
    (item.step ? stepLabels[item.step] : undefined) ??
    'Учебный шаг'
  );
}

function PlanAction({ item }: { item: LearnPlanItem }) {
  if (item.kind === 'review_mix')
    return (
      <LearnStartButton className="learn-button" action={{ kind: 'warmup' }}>
        Начать
      </LearnStartButton>
    );
  if (item.kind === 'base_check' && item.unitSlug)
    return (
      <LearnStartButton
        className="learn-button"
        action={{ kind: 'base_check', slug: item.unitSlug }}
      >
        Начать
      </LearnStartButton>
    );
  if (item.kind === 'section_test' && item.sectionSlug)
    return (
      <LearnStartButton
        className="learn-button"
        action={{ kind: 'section', slug: item.sectionSlug }}
      >
        Начать тест
      </LearnStartButton>
    );
  if (item.kind === 'mock')
    return (
      <Button asChild className="learn-button">
        <Link to="/probniki">К пробникам</Link>
      </Button>
    );
  if (item.subjectSlug && item.unitSlug)
    return (
      <Button asChild className="learn-button">
        <Link
          to="/path"
          search={{ subject: item.subjectSlug, unit: item.unitSlug }}
          resetScroll={false}
        >
          Продолжить
        </Link>
      </Button>
    );
  return null;
}

export function TodayPanel({
  plan,
  forecast,
  mistakes,
  paths,
  onOpenUnit,
}: {
  plan: LearnPlan | undefined;
  forecast: LearnForecast | undefined;
  mistakes: number;
  paths: readonly LearnPath[];
  onOpenUnit?: () => void;
}) {
  const firstPending = plan?.items.find(
    (item) => item.status === 'pending',
  )?.key;
  const completedMinutes = plan?.items.reduce(
    (sum, item) => sum + (item.status === 'done' ? item.minutes : 0),
    0,
  );
  const units = paths.flatMap((path) =>
    path.sections.flatMap((section) => section.units),
  );
  return (
    <div className="learn-rail-cards">
      <section className="learn-rail-card">
        <header>
          <h2>Сегодня в плане</h2>
          {plan && (
            <span>
              {completedMinutes} из {plan.dailyMinutes} мин
            </span>
          )}
        </header>
        {plan ? (
          <>
            <ul className="learn-today">
              {plan.items.map((item) => {
                const done = item.status === 'done';
                const title = planTitle(item, paths);
                return (
                  <li key={item.key} data-done={done}>
                    <span
                      className="learn-today__check"
                      role="img"
                      aria-label={done ? 'Выполнено' : 'В плане'}
                    >
                      {done && <Check size={14} aria-hidden="true" />}
                    </span>
                    <div>
                      {!done &&
                      item.subjectSlug &&
                      item.unitSlug &&
                      item.kind === 'unit_step' ? (
                        <Link
                          className="learn-rail-link"
                          to="/path"
                          search={{
                            subject: item.subjectSlug,
                            unit: item.unitSlug,
                          }}
                          resetScroll={false}
                          onClick={onOpenUnit}
                        >
                          {title}
                        </Link>
                      ) : (
                        <strong>{title}</strong>
                      )}
                      <small>
                        {item.reason} · {item.minutes} мин
                      </small>
                      {item.key === firstPending && (
                        <div
                          className="learn-today__action"
                          onClick={
                            item.kind === 'unit_step' ? onOpenUnit : undefined
                          }
                        >
                          <PlanAction item={item} />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {plan.items.length === 0 && (
              <p>Сегодня запланированных шагов нет.</p>
            )}
            {plan.outlook && (
              <p className="learn-outlook">
                {plan.outlook}{' '}
                <Link to="/progress" hash="learning-goals">
                  Настроить цель
                </Link>
              </p>
            )}
          </>
        ) : (
          <p>План пока недоступен.</p>
        )}
      </section>
      {forecast && (
        <section className="learn-rail-card">
          <header>
            <h2>Прогноз балла</h2>
          </header>
          <div className="learn-forecast-number">
            <strong>
              {forecast.estimate.lower}–{forecast.estimate.upper}
            </strong>
            <span>из 245</span>
          </div>
          <meter
            min={0}
            max={245}
            value={forecast.estimate.upper}
            aria-label="Верхняя граница прогноза"
          />
          <p>{forecast.estimate.notice} Официальный балл определит ОРТ.</p>
          {forecast.focusUnits.length > 0 && (
            <>
              <h3>Больше всего даст</h3>
              <ul className="learn-focus-units">
                {forecast.focusUnits.slice(0, 3).map((slug) => {
                  const unit = units.find((entry) => entry.slug === slug);
                  const subject = learnSubjectFromSlug(slug);
                  return unit && subject ? (
                    <li key={slug}>
                      <Link
                        className="learn-rail-link"
                        to="/path"
                        search={{ subject, unit: slug }}
                        resetScroll={false}
                        onClick={onOpenUnit}
                      >
                        {unit.title}
                      </Link>
                    </li>
                  ) : null;
                })}
              </ul>
            </>
          )}
        </section>
      )}
      {mistakes > 0 && (
        <section className="learn-rail-card">
          <header>
            <h2>Мои ошибки</h2>
          </header>
          <p>
            {mistakes} {pluralRu(mistakes, ['задание', 'задания', 'заданий'])}{' '}
            на разбор
          </p>
          <Button asChild variant="outline">
            <Link to="/mistakes">Разобрать</Link>
          </Button>
        </section>
      )}
    </div>
  );
}
