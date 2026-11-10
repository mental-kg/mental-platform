import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock3,
  GraduationCap,
  Target,
} from 'lucide-react';
import type { LearningOverview } from '@/entities/learning';
import { Progress } from '@/shared/ui';
import { OrtPreparation } from './ort-preparation';
import { HomeStreak } from './home-streak';
import './platform-today.css';

const subjectSymbols = {
  math: 'x²',
  analogies: 'A : B',
  reading: 'Аа',
  grammar: 'А, Б',
};

export function PlatformToday({ data }: { data: LearningOverview }) {
  const completedLessons = data.lessons.filter(
    (lesson) => lesson.completed,
  ).length;
  const nextLesson =
    data.lessons.find((lesson) => !lesson.completed) ?? data.lessons[0];
  return (
    <div className="platform-today">
      <header className="today-heading">
        <div>
          <h1>Продолжим учиться, {data.profile.name.split(' ')[0]}</h1>
        </div>
      </header>
      <div className="today-layout">
        <div className="today-content">
          {nextLesson && (
            <section
              className="today-continue"
              aria-labelledby="continue-title"
            >
              <div
                className={`course-cover course-cover--${nextLesson.subjectId}`}
                aria-hidden="true"
              >
                <span>{subjectSymbols[nextLesson.subjectId]}</span>
              </div>
              <div className="today-continue__body">
                <span className="today-continue__meta">
                  <BookOpen size={15} aria-hidden="true" />
                  {nextLesson.completed
                    ? 'Повторить изученное'
                    : 'Следующая тема'}
                </span>
                <h2 id="continue-title">{nextLesson.title}</h2>
                <p>{nextLesson.summary}</p>
                <div className="today-continue__bottom">
                  <span>
                    <Clock3 size={15} aria-hidden="true" />
                    {nextLesson.minutes} мин · {nextLesson.questions.length}{' '}
                    вопроса
                  </span>
                  <Link
                    className="ui-button ui-button-primary"
                    to="/assignments"
                    search={{ item: nextLesson.id }}
                  >
                    {nextLesson.completed ? 'Повторить тему' : 'Начать урок'}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          )}
          <OrtPreparation data={data} />
          <section className="today-courses" aria-labelledby="courses-title">
            <div className="today-section-heading">
              <h2 id="courses-title">Ваши направления</h2>
            </div>
            <div className="today-course-grid">
              {data.subjects.map((subject) => {
                const lessons = data.lessons.filter(
                  (item) => item.subjectId === subject.id,
                );
                const done = lessons.filter((item) => item.completed).length;
                const next =
                  lessons.find((item) => !item.completed) ?? lessons[0];
                return (
                  <Link
                    key={subject.id}
                    to="/assignments"
                    search={next ? { item: next.id } : {}}
                    className="today-course"
                  >
                    <div
                      className={`course-cover course-cover--${subject.id}`}
                      aria-hidden="true"
                    >
                      <span>{subjectSymbols[subject.id]}</span>
                    </div>
                    <div className="today-course__body">
                      <h3>{subject.name}</h3>
                      <p>
                        {done} из {lessons.length} тем пройдено
                      </p>
                      <Progress
                        value={done}
                        max={Math.max(lessons.length, 1)}
                        label={`${subject.name}: ${String(done)} из ${String(lessons.length)} тем`}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
          <Link to="/probniki" className="today-exam">
            <GraduationCap size={28} aria-hidden="true" />
            <span>
              <strong>Готовы проверить себя?</strong>
              <small>Пройдите пробный ОРТ и разберите каждый ответ.</small>
            </span>
            <ArrowRight size={21} aria-hidden="true" />
          </Link>
        </div>
        <aside className="today-aside" aria-label="Прогресс подготовки">
          <HomeStreak data={data} />
          <section className="today-goal" aria-labelledby="today-goal-title">
            <div className="today-section-heading">
              <h2 id="today-goal-title">
                Иду к {data.profile.targetScore} баллам ОРТ
              </h2>
              <Target size={19} aria-hidden="true" />
            </div>
            <p>
              Пройдено уроков: {completedLessons} из {data.lessons.length}
            </p>
            <Progress
              value={completedLessons}
              max={Math.max(data.lessons.length, 1)}
              label="Пройденные уроки"
            />
            <div className="today-goal__subjects">
              {data.subjects.map((subject) => {
                const lessons = data.lessons.filter(
                  (item) => item.subjectId === subject.id,
                );
                const done = lessons.filter((item) => item.completed).length;
                return (
                  <div key={subject.id}>
                    <span>{subject.name}</span>
                    <strong>
                      {lessons.length
                        ? Math.round((done / lessons.length) * 100)
                        : 0}
                      %
                    </strong>
                  </div>
                );
              })}
            </div>
            <Link to="/settings">Изменить цель</Link>
          </section>
          <section className="today-homework">
            <h2>Ближайшие задания</h2>
            {data.homework
              .filter((item) => !item.completed)
              .slice(0, 2)
              .map((item) => (
                <Link to="/homework" search={{ item: item.id }} key={item.id}>
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {item.minutes} мин · до{' '}
                      {new Intl.DateTimeFormat('ru', {
                        day: 'numeric',
                        month: 'short',
                      }).format(new Date(item.dueDate))}
                    </small>
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </Link>
              ))}
            {data.homework.every((item) => item.completed) && (
              <p>Все задания выполнены.</p>
            )}
            <Link to="/homework" className="today-homework__all">
              Все задания <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
