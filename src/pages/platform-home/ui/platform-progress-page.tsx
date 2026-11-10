import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Progress, Select } from '@/shared/ui';
import { BookOpen, Calculator, Languages, Lightbulb } from 'lucide-react';
import { useLearning, type LearningOverview } from '@/entities/learning';
import { ErrorState, LoadingState } from '@/shared/ui';
import './platform-progress-page.css';

const subjectIcons = {
  math: Calculator,
  analogies: Lightbulb,
  reading: BookOpen,
  grammar: Languages,
};

const kindLabels = {
  lesson: 'Урок',
  homework: 'Домашнее задание',
  practice: 'Практика',
};

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
});

function dateKey(date: Date) {
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function Activity({ data }: { data: LearningOverview }) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - 6 + index,
    );
    const key = dateKey(date);
    return {
      date: key,
      label: dateFormatter.format(date),
      weekday: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(
        date,
      ),
      minutes: data.activity.find((day) => day.date === key)?.minutes ?? 0,
    };
  });
  const total = days.reduce((sum, day) => sum + day.minutes, 0);
  const maximum = Math.max(
    data.profile.dailyMinutes,
    ...days.map((day) => day.minutes),
    1,
  );

  return (
    <section
      className="platform-progress__panel"
      aria-labelledby="activity-title"
    >
      <div className="platform-progress__section-heading">
        <div>
          <h2 id="activity-title">Последние 7 дней</h2>
          <p>
            {total} мин подготовки · цель {data.profile.dailyMinutes} мин в день
          </p>
        </div>
      </div>
      {total === 0 && (
        <p>Здесь появится время подготовки после первого занятия.</p>
      )}
      <div
        className="platform-progress__chart"
        role="img"
        aria-label={`Время подготовки за 7 дней: ${days.map((day) => `${day.label}: ${String(day.minutes)} мин`).join(', ')}.`}
      >
        {days.map((day) => (
          <div
            key={day.date}
            className="platform-progress__chart-day"
            aria-hidden="true"
          >
            <span className="platform-progress__chart-value">
              {day.minutes}
            </span>
            <div className="platform-progress__chart-track">
              <span
                className={`platform-progress__chart-bar${day.minutes >= data.profile.dailyMinutes ? ' platform-progress__chart-bar--goal' : ''}`}
                style={{ height: `${String((day.minutes / maximum) * 100)}%` }}
              />
            </div>
            <span>{day.weekday}</span>
          </div>
        ))}
      </div>
      <details className="platform-progress__chart-details">
        <summary>Время по дням</summary>
        <table>
          <caption>Время подготовки за последние 7 дней</caption>
          <thead>
            <tr>
              <th scope="col">Дата</th>
              <th scope="col">Минуты</th>
              <th scope="col">Цель дня</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date}>
                <th scope="row">{day.label}</th>
                <td>{day.minutes}</td>
                <td>
                  {day.minutes >= data.profile.dailyMinutes
                    ? 'Достигнута'
                    : 'Не достигнута'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function ProgressContent({ data }: { data: LearningOverview }) {
  const [subject, setSubject] = useState('all');
  const [kind, setKind] = useState('all');
  const attempts = data.history.reduce(
    (sum, attempt) => sum + attempt.total,
    0,
  );
  const correct = data.history.reduce(
    (sum, attempt) => sum + attempt.correct,
    0,
  );
  const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : null;
  const history = [...data.history]
    .filter(
      (attempt) =>
        (subject === 'all' || attempt.subjectId === subject) &&
        (kind === 'all' || attempt.kind === kind),
    )
    .sort((left, right) => right.completedAt.localeCompare(left.completedAt));
  const completedLessons = data.lessons.filter(
    (lesson) => lesson.completed,
  ).length;

  return (
    <div className="platform-progress">
      <header className="platform-progress__heading">
        <h1>Мой прогресс</h1>
        <p>Как продвигается подготовка к ОРТ</p>
      </header>
      <div className="platform-progress__overview">
        <section
          className="platform-progress__goal"
          aria-labelledby="progress-goal-title"
        >
          <h2 id="progress-goal-title">
            Цель: {data.profile.targetScore} баллов
          </h2>
          <p className="platform-progress__score">
            <strong>{data.lastTest.score}</strong>
            <span>из {data.lastTest.maxScore}</span>
          </p>
          <p>Результат последнего пробного теста</p>
          <Progress
            value={data.lastTest.score}
            max={data.profile.targetScore}
            label={`Последний тест: ${String(data.lastTest.score)} баллов. Цель: ${String(data.profile.targetScore)}`}
          />
          <Link to="/settings">Изменить цель</Link>
        </section>
        <section
          className="platform-progress__training"
          aria-labelledby="training-title"
        >
          <h2 id="training-title">Учебная практика</h2>
          <dl>
            <div>
              <dt>Точность ответов</dt>
              <dd>
                {accuracy === null
                  ? 'Пока нет ответов'
                  : `${String(accuracy)}%`}
              </dd>
            </div>
            <div>
              <dt>Уроков пройдено</dt>
              <dd>
                {completedLessons} из {data.lessons.length}
              </dd>
            </div>
            <div>
              <dt>Заданий выполнено</dt>
              <dd>
                {data.homework.filter((task) => task.completed).length} из{' '}
                {data.homework.length}
              </dd>
            </div>
          </dl>
          <p>
            Точность считается по завершённым занятиям и не переводится в баллы
            ОРТ.
          </p>
        </section>
      </div>
      <div className="platform-progress__middle">
        <section
          className="platform-progress__panel"
          aria-labelledby="subjects-progress-title"
        >
          <h2 id="subjects-progress-title">Пройденные уроки</h2>
          <div className="platform-progress__subjects">
            {data.subjects.map((item) => {
              const lessons = data.lessons.filter(
                (lesson) => lesson.subjectId === item.id,
              );
              const completed = lessons.filter(
                (lesson) => lesson.completed,
              ).length;
              const Icon = subjectIcons[item.id];
              return (
                <div
                  key={item.id}
                  className={`platform-progress__subject platform-progress__subject--${item.id}`}
                >
                  <div className="platform-progress__subject-heading">
                    <Icon size={21} aria-hidden="true" />
                    <h3>{item.name}</h3>
                    <span>
                      {completed} из {lessons.length}
                    </span>
                  </div>
                  <Progress
                    value={completed}
                    max={Math.max(lessons.length, 1)}
                    label={`${item.name}: пройдено ${String(completed)} из ${String(lessons.length)} уроков`}
                  />
                  {lessons.length === 0 && <p>Уроки пока не добавлены</p>}
                </div>
              );
            })}
          </div>
        </section>
        <Activity data={data} />
      </div>
      <section
        className="platform-progress__history"
        aria-labelledby="history-title"
      >
        <div className="platform-progress__section-heading">
          <div>
            <h2 id="history-title">История занятий</h2>
            <p>Результаты завершённых уроков и заданий</p>
          </div>
        </div>
        <div className="platform-progress__filters">
          <Select
            label="Раздел"
            value={subject}
            onChange={(event) => {
              setSubject(event.target.value);
            }}
            options={[
              { value: 'all', label: 'Все разделы' },
              ...data.subjects.map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ]}
          />
          <Select
            label="Вид занятия"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value);
            }}
            options={[
              { value: 'all', label: 'Все занятия' },
              { value: 'lesson', label: 'Уроки' },
              { value: 'homework', label: 'Домашние задания' },
              { value: 'practice', label: 'Практика' },
            ]}
          />
        </div>
        {history.length > 0 ? (
          <ul className="platform-progress__history-list">
            {history.map((attempt) => (
              <li key={attempt.id}>
                <div>
                  <h3>{attempt.title}</h3>
                  <p>
                    {
                      data.subjects.find(
                        (item) => item.id === attempt.subjectId,
                      )?.name
                    }{' '}
                    · {kindLabels[attempt.kind]}
                  </p>
                </div>
                <div className="platform-progress__history-result">
                  <strong>
                    {attempt.correct} из {attempt.total} верно
                  </strong>
                  <p>
                    <time dateTime={attempt.completedAt}>
                      {dateFormatter.format(new Date(attempt.completedAt))}
                    </time>{' '}
                    · {attempt.minutes} мин
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="platform-progress__empty">
            <h3>
              {data.history.length === 0
                ? 'Занятия ещё впереди'
                : 'По этим фильтрам занятий нет'}
            </h3>
            <p>
              {data.history.length === 0
                ? 'Пройдите урок или выполните задание. Результат появится здесь.'
                : 'Выберите другой раздел или вид занятия.'}
            </p>
            {data.history.length === 0 && (
              <Link to="/assignments">Перейти к урокам</Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export function PlatformProgressPage() {
  const learning = useLearning();
  if (learning.isPending) return <LoadingState text="Загружаем прогресс…" />;
  if (learning.isError)
    return (
      <ErrorState
        error={learning.error}
        onRetry={() => void learning.refetch()}
      />
    );
  return <ProgressContent data={learning.data} />;
}
