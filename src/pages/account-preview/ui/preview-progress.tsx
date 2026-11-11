import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Flame,
  Medal,
  TrendingUp,
} from 'lucide-react';
import type { AccountPreview } from '@/entities/account-preview';
import type { Session } from '@/entities/session';
import './preview-progress.css';

const numberFormat = new Intl.NumberFormat('ru-RU');
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value));
}

function radarPoints(values: number[], radius: number, center = 160) {
  return values
    .map((value, index) => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / values.length;
      const distance = (radius * clampPercent(value)) / 100;
      return `${String(center + Math.cos(angle) * distance)},${String(center + Math.sin(angle) * distance)}`;
    })
    .join(' ');
}

function SkillRadar({ skills }: { skills: AccountPreview['skills'] }) {
  if (skills.length < 3) {
    return (
      <p className="ap-progress__empty">
        Пока недостаточно данных для диаграммы.
      </p>
    );
  }

  const previous = skills.map((skill) => skill.previous);
  const current = skills.map((skill) => skill.value);

  return (
    <div className="ap-progress__radar-wrap">
      <svg
        className="ap-progress__radar"
        viewBox="0 0 320 320"
        role="img"
        aria-label={`Уровень по ${String(skills.length)} направлениям. Точные значения перечислены ниже.`}
      >
        {[25, 50, 75, 100].map((level) => (
          <polygon
            key={level}
            points={radarPoints(
              skills.map(() => level),
              118,
            )}
            className="ap-progress__radar-grid"
          />
        ))}
        {skills.map((skill, index) => {
          const angle = -Math.PI / 2 + (index * 2 * Math.PI) / skills.length;
          return (
            <line
              key={skill.id}
              x1="160"
              y1="160"
              x2={160 + Math.cos(angle) * 118}
              y2={160 + Math.sin(angle) * 118}
              className="ap-progress__radar-axis"
            />
          );
        })}
        <polygon
          points={radarPoints(previous, 118)}
          className="ap-progress__radar-previous"
        />
        <polygon
          points={radarPoints(current, 118)}
          className="ap-progress__radar-current"
        />
        {skills.map((skill, index) => {
          const angle = -Math.PI / 2 + (index * 2 * Math.PI) / skills.length;
          const distance = (118 * clampPercent(skill.value)) / 100;
          return (
            <circle
              key={skill.id}
              cx={160 + Math.cos(angle) * distance}
              cy={160 + Math.sin(angle) * distance}
              r="4"
              className="ap-progress__radar-dot"
            />
          );
        })}
      </svg>
      <div className="ap-progress__radar-labels" aria-hidden="true">
        {skills.map((skill) => (
          <span key={skill.id}>{skill.name}</span>
        ))}
      </div>
    </div>
  );
}

function LessonHistory({ recent }: { recent: AccountPreview['recent'] }) {
  if (!recent.length) {
    return (
      <div className="ap-progress__empty">
        <p>Здесь появятся завершённые занятия.</p>
        <Link to="/homework" className="ap-progress__text-link">
          Перейти к занятиям <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <ol className="ap-progress__history">
      {recent.map((item) => (
        <li key={item.id} className="ap-progress__history-item">
          <span className="ap-progress__history-icon" aria-hidden="true">
            <BookOpen size={19} />
          </span>
          <div className="ap-progress__history-main">
            <strong>{item.title}</strong>
            <span>
              {item.subject} · {formatDate(item.date)}
            </span>
          </div>
          <div className="ap-progress__history-result">
            <strong>{numberFormat.format(item.accuracy)}%</strong>
            <span>{numberFormat.format(item.minutes)} мин</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PreviewProgressPage({
  data,
  session,
}: {
  data: AccountPreview;
  session: Session;
}) {
  const [tab, setTab] = useState<'overview' | 'history'>('overview');
  const profileName = session.name ?? 'Имя не указано';
  const maxMinutes = Math.max(1, ...data.activity.map((day) => day.minutes));
  const bestSkill = [...data.skills].sort((a, b) => b.value - a.value)[0];
  const gainedSkills = data.skills.filter(
    (skill) => skill.value > skill.previous,
  ).length;

  return (
    <div className="ap-progress">
      <div className="ap-progress__header">
        <div>
          <h1>Мой прогресс</h1>
          <p>Все результаты подготовки в одном месте</p>
        </div>
        <Link to="/homework" className="ap-progress__action">
          Продолжить занятия <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>

      <div
        className="ap-progress__tabs"
        role="tablist"
        aria-label="Разделы прогресса"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
            return;
          event.preventDefault();
          const next =
            event.key === 'Home'
              ? 'overview'
              : event.key === 'End'
                ? 'history'
                : tab === 'overview'
                  ? 'history'
                  : 'overview';
          setTab(next);
          document.getElementById(`ap-progress-${next}-tab`)?.focus();
        }}
      >
        <button
          type="button"
          id="ap-progress-overview-tab"
          role="tab"
          aria-selected={tab === 'overview'}
          tabIndex={tab === 'overview' ? 0 : -1}
          aria-controls="ap-progress-overview"
          onClick={() => {
            setTab('overview');
          }}
        >
          Обзор
        </button>
        <button
          type="button"
          id="ap-progress-history-tab"
          role="tab"
          aria-selected={tab === 'history'}
          tabIndex={tab === 'history' ? 0 : -1}
          aria-controls="ap-progress-history"
          onClick={() => {
            setTab('history');
          }}
        >
          История занятий
        </button>
      </div>

      {tab === 'overview' ? (
        <div
          id="ap-progress-overview"
          role="tabpanel"
          aria-labelledby="ap-progress-overview-tab"
          className="ap-progress__panel"
        >
          <div className="ap-progress__top-grid">
            <section
              className="ap-progress__card ap-progress__identity"
              aria-labelledby="ap-progress-skills-title"
            >
              <div className="ap-progress__identity-heading">
                <span className="ap-progress__avatar" aria-hidden="true">
                  {profileName.trim().charAt(0).toUpperCase()}
                </span>
                <div className="ap-progress__person">
                  <strong>{profileName}</strong>
                  <span>
                    {session.grade === null
                      ? 'Класс не указан'
                      : `${String(session.grade)} класс`}
                  </span>
                </div>
                <div className="ap-progress__score">
                  <strong>{numberFormat.format(data.stats.score)}</strong>
                  <span>баллов · демо</span>
                </div>
              </div>
              <div className="ap-progress__section-heading">
                <div>
                  <h2 id="ap-progress-skills-title">Навыки</h2>
                  <p>Твой уровень по направлениям ОРТ</p>
                </div>
              </div>
              {data.skills.length ? (
                <ul className="ap-progress__skills">
                  {data.skills.map((skill) => (
                    <li key={skill.id}>
                      <div className="ap-progress__skill-label">
                        <span>{skill.name}</span>
                        <strong>{numberFormat.format(skill.value)}%</strong>
                      </div>
                      <div
                        className="ap-progress__skill-track"
                        role="meter"
                        aria-label={skill.name}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={skill.value}
                      >
                        <span
                          style={{
                            width: `${String(clampPercent(skill.value))}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ap-progress__empty">
                  Навыки появятся после первых занятий.
                </p>
              )}
            </section>

            <section
              className="ap-progress__card ap-progress__analysis"
              aria-labelledby="ap-progress-analysis-title"
            >
              <div className="ap-progress__section-heading">
                <div>
                  <h2 id="ap-progress-analysis-title">Карта навыков</h2>
                  <p>Как меняется твоя подготовка</p>
                </div>
                <span className="ap-progress__trend">
                  <TrendingUp size={16} aria-hidden="true" /> {gainedSkills} из{' '}
                  {data.skills.length} растут
                </span>
              </div>
              <div className="ap-progress__legend">
                <span>
                  <i className="ap-progress__legend-current" /> Сейчас
                </span>
                <span>
                  <i className="ap-progress__legend-previous" /> Раньше
                </span>
              </div>
              <SkillRadar skills={data.skills} />
              {bestSkill && (
                <p className="ap-progress__analysis-note">
                  <CheckCircle2 size={17} aria-hidden="true" /> Сильная сторона:{' '}
                  <strong>{bestSkill.name}</strong>
                </p>
              )}
            </section>
          </div>

          <section
            className="ap-progress__summary"
            aria-label="Результаты подготовки"
          >
            <div>
              <BookOpen size={20} aria-hidden="true" />
              <strong>{numberFormat.format(data.stats.lessons)}</strong>
              <span>занятий пройдено</span>
            </div>
            <div>
              <Medal size={20} aria-hidden="true" />
              <strong>{numberFormat.format(data.stats.courses)}</strong>
              <span>курсов завершено</span>
            </div>
            <div>
              <CheckCircle2 size={20} aria-hidden="true" />
              <strong>{numberFormat.format(data.stats.accuracy)}%</strong>
              <span>точность ответов</span>
            </div>
            <div>
              <Clock3 size={20} aria-hidden="true" />
              <strong>{numberFormat.format(data.stats.minutes)}</strong>
              <span>минут занятий</span>
            </div>
          </section>

          <div className="ap-progress__lower-grid">
            <section
              className="ap-progress__card ap-progress__activity"
              aria-labelledby="ap-progress-activity-title"
            >
              <div className="ap-progress__section-heading">
                <div>
                  <h2 id="ap-progress-activity-title">Активность</h2>
                  <p>Время занятий за последние 7 дней</p>
                </div>
                <span className="ap-progress__period">7 дней</span>
              </div>
              {data.activity.length ? (
                <div
                  className="ap-progress__chart"
                  role="img"
                  aria-label={data.activity
                    .map(
                      (day) =>
                        `${day.day}: ${String(day.minutes)} минут, ${String(day.lessons)} занятий`,
                    )
                    .join('; ')}
                >
                  {data.activity.map((day) => (
                    <div className="ap-progress__chart-day" key={day.day}>
                      <div className="ap-progress__chart-bar-wrap">
                        <span
                          className="ap-progress__chart-bar"
                          style={{
                            height: `${String(Math.max(day.minutes > 0 ? 6 : 0, (day.minutes / maxMinutes) * 100))}%`,
                          }}
                        />
                      </div>
                      <span>{day.day}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="ap-progress__empty">
                  Активность появится после первых занятий.
                </p>
              )}
              <div className="ap-progress__activity-foot">
                <Flame size={17} aria-hidden="true" />
                <strong>
                  {numberFormat.format(data.stats.streak)} дней подряд
                </strong>
                <span>в ритме подготовки</span>
              </div>
            </section>
            <section
              className="ap-progress__card ap-progress__recent"
              aria-labelledby="ap-progress-recent-title"
            >
              <div className="ap-progress__section-heading">
                <div>
                  <h2 id="ap-progress-recent-title">Недавние занятия</h2>
                  <p>Последние результаты</p>
                </div>
                <button
                  type="button"
                  className="ap-progress__text-link"
                  onClick={() => {
                    setTab('history');
                  }}
                >
                  Вся история <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
              <LessonHistory recent={data.recent.slice(0, 3)} />
            </section>
          </div>

          <section
            className="ap-progress__card ap-progress__achievements"
            aria-labelledby="ap-progress-achievements-title"
          >
            <div className="ap-progress__section-heading">
              <div>
                <h2 id="ap-progress-achievements-title">Достижения</h2>
                <p>Новые шаги в подготовке</p>
              </div>
            </div>
            {data.achievements.length ? (
              <ul className="ap-progress__achievement-list">
                {data.achievements.map((item) => (
                  <li
                    key={item.id}
                    className={
                      item.unlocked
                        ? 'ap-progress__achievement'
                        : 'ap-progress__achievement ap-progress__achievement--locked'
                    }
                  >
                    <span
                      className="ap-progress__achievement-icon"
                      aria-hidden="true"
                    >
                      <Medal size={23} />
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.description}</p>
                      <small>
                        {item.unlocked
                          ? formatDate(item.date)
                          : item.date || 'Ещё впереди'}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ap-progress__empty">
                Достижения появятся по мере подготовки.
              </p>
            )}
          </section>
        </div>
      ) : (
        <section
          id="ap-progress-history"
          role="tabpanel"
          aria-labelledby="ap-progress-history-tab"
          className="ap-progress__card ap-progress__full-history"
        >
          <div className="ap-progress__section-heading">
            <div>
              <h2>История занятий</h2>
              <p>Твои завершённые занятия и результаты</p>
            </div>
          </div>
          <LessonHistory recent={data.recent} />
        </section>
      )}
    </div>
  );
}
