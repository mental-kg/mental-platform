import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Clock3, Target } from 'lucide-react';
import type { ProgressOverview, ProgressSection } from '@/entities/learning';
import { LearnStartButton } from '@/features/learn-activity';
import { Button } from '@/shared/ui';
import { pluralRu } from '@/shared/lib/plural-ru';
import { percent, progressSections, scoreLabel } from '../model/progress-view';
import { ProgressSparkline } from './progress-charts';

const sources = {
  diagnostic: 'По результату диагностики',
  practice: 'По ответам на занятиях',
  mocks: 'По пробникам и занятиям',
};

function ForecastScale({
  forecast,
}: {
  forecast: ProgressOverview['forecast'];
}) {
  const position = (value: number) =>
    ((value - forecast.scaleMin) / (forecast.scaleMax - forecast.scaleMin)) *
    100;
  return (
    <div className="progress-score-range" aria-hidden="true">
      <div className="progress-score-range__track">
        <span
          className="progress-score-range__fill"
          style={{ width: String(position(forecast.point)) + '%' }}
        />
        <span
          className="progress-score-range__interval"
          style={{
            left: String(position(forecast.low)) + '%',
            width:
              String(position(forecast.high) - position(forecast.low)) + '%',
          }}
        />
        {forecast.goal !== null && (
          <span
            className="progress-score-range__goal"
            style={{ left: String(position(forecast.goal)) + '%' }}
          />
        )}
      </div>
      <div className="progress-score-range__scale">
        <span>{forecast.scaleMin}</span>
        <span>{forecast.scaleMax}</span>
      </div>
    </div>
  );
}

export function ForecastCard({
  forecast,
  goalLabel,
}: {
  forecast: ProgressOverview['forecast'];
  goalLabel?: string | null;
}) {
  const basis = forecast.basis;
  const goal = forecast.goal;
  const displayedGoal =
    goal === null
      ? null
      : goalLabel && goalLabel !== String(goal)
        ? goalLabel + ' баллов'
        : scoreLabel(goal);
  return (
    <section
      className="progress-card progress-forecast"
      aria-labelledby="progress-forecast-title"
    >
      <header className="progress-card__heading">
        <h2 id="progress-forecast-title">Прогноз балла</h2>
        <span className="progress-forecast__icon">
          <Target size={22} aria-hidden="true" />
        </span>
      </header>
      {basis !== 'none' ? (
        <>
          <div className="progress-forecast__overview">
            <div>
              <span className="progress-forecast__score">{forecast.point}</span>
              <span className="progress-forecast__unit">
                {' '}
                {pluralRu(forecast.point, ['балл', 'балла', 'баллов'])}
              </span>
              <p className="progress-forecast__interval">
                Диапазон {forecast.low}–{forecast.high}
              </p>
            </div>
            {forecast.history.length > 1 && (
              <div className="progress-forecast__trend">
                <ProgressSparkline
                  values={forecast.history.map(({ point }) => point)}
                  label="Недельная динамика прогноза"
                />
                {forecast.monthDelta !== null && (
                  <span>
                    {forecast.monthDelta > 0 ? '+' : ''}
                    {forecast.monthDelta} за месяц
                  </span>
                )}
              </div>
            )}
          </div>
          <ForecastScale forecast={forecast} />
          <p className="progress-forecast__source">
            {sources[basis]}. Приблизительная оценка для подготовки.
          </p>
        </>
      ) : (
        <div className="progress-forecast__empty">
          <strong>Пока мало данных</strong>
          <p>Пройди диагностику, чтобы увидеть примерную оценку.</p>
          <Button asChild>
            <Link to="/path/diagnostic">
              Пройти диагностику <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}
      <div className="progress-forecast__footer">
        <div>
          <Target size={16} aria-hidden="true" />
          {goal === null ? (
            'Цель пока не задана'
          ) : (
            <span>
              Цель <strong>{displayedGoal}</strong>
            </span>
          )}
        </div>
        {forecast.daysLeft !== null && (
          <div>
            <Clock3 size={16} aria-hidden="true" />
            {forecast.daysLeft === 0
              ? 'Дата ОРТ наступила'
              : 'До ОРТ ' +
                String(forecast.daysLeft) +
                ' ' +
                pluralRu(forecast.daysLeft, ['день', 'дня', 'дней'])}
          </div>
        )}
        {goal !== null && basis !== 'none' && (
          <div>
            {forecast.point < goal
              ? (goalLabel && goalLabel !== String(goal)
                  ? 'До верхней границы цели '
                  : 'До цели ') + scoreLabel(goal - forecast.point)
              : 'По прогнозу цель достигнута'}
          </div>
        )}
      </div>
    </section>
  );
}

type Section = ProgressOverview['sections'][number];

export function SectionsCard({ sections }: { sections: Section[] }) {
  return (
    <section
      className="progress-card progress-sections"
      aria-labelledby="progress-sections-title"
    >
      <header className="progress-card__heading">
        <h2 id="progress-sections-title">Разделы ОРТ</h2>
      </header>
      {sections.length === 0 ? (
        <p className="progress-empty-line">
          Данные по разделам пока недоступны.
        </p>
      ) : (
        <ul className="progress-section-list">
          {sections.map((section) => (
            <li key={section.key}>
              <div className="progress-section-list__label">
                <strong>{section.title}</strong>
                <span>
                  {section.answered > 0
                    ? percent(section.mastery)
                    : 'Пока нет ответов'}
                </span>
              </div>
              <div className="progress-section-list__track" aria-hidden="true">
                <span
                  style={{
                    width:
                      section.answered > 0 ? percent(section.mastery) : '0%',
                  }}
                />
                {section.answered > 0 && section.goalMastery !== null && (
                  <i style={{ left: percent(section.goalMastery) }} />
                )}
              </div>
              {section.answered > 0 && (
                <p className="progress-section-list__meta">
                  Оценка {section.predictedCorrect} из {section.questions}
                  {section.goalMastery !== null &&
                    ' · цель ' + percent(section.goalMastery)}
                  {section.delta30d !== null &&
                    ' · ' +
                      (section.delta30d > 0 ? '+' : '') +
                      String(Math.round(section.delta30d * 100)) +
                      ' п. п. за 30 дней'}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PracticeTopic({
  id,
  label,
  available,
}: {
  id: string;
  label: string;
  available?: boolean | undefined;
}) {
  return available === false ? (
    <small className="progress-topic-unavailable">Нужно пройти основы</small>
  ) : (
    <LearnStartButton
      className="progress-topic-action"
      variant="outline"
      action={{ kind: 'progress-topic', slug: id }}
    >
      {label}
    </LearnStartButton>
  );
}

export function WeakTopicsCard({
  topics,
  hasAnswers,
}: {
  topics: ProgressOverview['weakTopics'];
  hasAnswers: boolean;
}) {
  return (
    <section
      className="progress-card progress-weak-topics"
      aria-labelledby="progress-weak-title"
    >
      <header className="progress-card__heading">
        <h2 id="progress-weak-title">Что подтянуть</h2>
      </header>
      {topics.length ? (
        <ul className="progress-weak-list">
          {topics.map((topic) => (
            <li key={topic.id}>
              <div>
                <strong>{topic.title}</strong>
                <p>
                  {progressSections[topic.section]} ·{' '}
                  {topic.accuracy === null
                    ? 'точность за 30 дней пока не рассчитана'
                    : percent(topic.accuracy) + ' верно за 30 дней'}
                </p>
              </div>
              <PracticeTopic
                id={topic.id}
                label="Потренировать"
                available={topic.canPractice}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="progress-empty-line">
          {hasAnswers
            ? 'Продолжай занятия. Здесь появятся темы, которым стоит уделить больше времени.'
            : 'Реши несколько задач, и здесь появятся рекомендации по темам.'}
        </p>
      )}
      <Link className="progress-link" to="/mistakes">
        Мои ошибки <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}

const topicOrder = { learning: 0, mastered: 1, new: 2 };
const topicLabels = {
  learning: 'В работе',
  mastered: 'Освоено',
  new: 'Не начато',
};

export function TopicsCard({ topics }: { topics: ProgressOverview['topics'] }) {
  const [filter, setFilter] = useState<ProgressSection>(
    topics[0]?.section ?? 'math',
  );
  const [expanded, setExpanded] = useState(false);
  const active = topics
    .filter((topic) => topic.section === filter)
    .sort(
      (a, b) =>
        Number(b.reviewInDays === 0) - Number(a.reviewInDays === 0) ||
        topicOrder[a.state] - topicOrder[b.state],
    );
  return (
    <section
      className="progress-card progress-topics"
      aria-labelledby="progress-topics-title"
    >
      <header className="progress-card__heading">
        <h2 id="progress-topics-title">Карта тем</h2>
      </header>
      {topics.length ? (
        <>
          <div
            className="progress-topic-filters"
            role="group"
            aria-label="Разделы карты тем"
          >
            {Object.entries(progressSections).map(([key, label]) => (
              <button
                type="button"
                aria-pressed={filter === key}
                key={key}
                onClick={() => {
                  const section = topics.find(
                    (topic) => topic.section === key,
                  )?.section;
                  if (section) {
                    setFilter(section);
                    setExpanded(false);
                  }
                }}
                disabled={!topics.some((topic) => topic.section === key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="progress-topic-counts">
            {Object.entries(topicLabels).map(([state, label]) => (
              <span data-state={state} key={state}>
                {label}{' '}
                <strong>
                  {active.filter((topic) => topic.state === state).length}
                </strong>
              </span>
            ))}
          </div>
          <ul className="progress-topic-list">
            {(expanded ? active : active.slice(0, 6)).map((topic) => (
              <li key={topic.id}>
                <div className="progress-topic-list__name">
                  <strong>{topic.title}</strong>
                  <span
                    className="progress-topic-status"
                    data-state={topic.state}
                  >
                    {topicLabels[topic.state]}
                  </span>
                  {topic.reviewInDays === 0 && (
                    <span className="progress-review-due">Пора повторить</span>
                  )}
                  {topic.reviewInDays !== null && topic.reviewInDays > 0 && (
                    <span>
                      Повтор через {topic.reviewInDays}{' '}
                      {pluralRu(topic.reviewInDays, ['день', 'дня', 'дней'])}
                    </span>
                  )}
                </div>
                <PracticeTopic
                  id={topic.id}
                  available={topic.canPractice}
                  label={
                    topic.reviewInDays === 0 ? 'Повторить' : 'Потренировать'
                  }
                />
              </li>
            ))}
          </ul>
          {active.length > 6 && (
            <Button
              variant="ghost"
              onClick={() => {
                setExpanded(!expanded);
              }}
              aria-expanded={expanded}
            >
              {expanded ? 'Свернуть карту' : 'Показать все темы раздела'}
            </Button>
          )}
        </>
      ) : (
        <p className="progress-empty-line">Темы программы пока недоступны.</p>
      )}
    </section>
  );
}

export function PaceCard({ sections }: { sections: Section[] }) {
  return (
    <section
      className="progress-card progress-pace"
      aria-labelledby="progress-pace-title"
    >
      <header className="progress-card__heading">
        <h2 id="progress-pace-title">Точность и темп</h2>
      </header>
      {sections.some((section) => section.answered > 0) ? (
        <>
          <p className="progress-pace__note">
            Ответы за последние 30 дней. Темп ОРТ указан для ориентира.
          </p>
          <div
            className="progress-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Таблица точности и темпа"
          >
            <table className="progress-table">
              <thead>
                <tr>
                  <th scope="col">Раздел</th>
                  <th scope="col">Точность</th>
                  <th scope="col">6 недель</th>
                  <th scope="col">Время на ответ</th>
                  <th scope="col">Темп ОРТ</th>
                </tr>
              </thead>
              <tbody>
                {sections.map((section) => (
                  <tr key={section.key}>
                    <th scope="row">{section.title}</th>
                    <td>{percent(section.accuracy30d)}</td>
                    <td>
                      <ProgressSparkline
                        values={section.accuracyWeekly}
                        label={'Точность по неделям · ' + section.title}
                      />
                    </td>
                    <td>
                      {section.avgSecPerQ === null
                        ? '—'
                        : String(Math.round(section.avgSecPerQ)) + ' сек'}
                    </td>
                    <td>{section.targetSecPerQ} сек</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="progress-empty-line">
          Точность и время на задачу появятся после занятий.
        </p>
      )}
    </section>
  );
}
