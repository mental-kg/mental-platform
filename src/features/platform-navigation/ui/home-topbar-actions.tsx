import { Link } from '@tanstack/react-router';
import { Bell, BookOpen, Gift } from 'lucide-react';
import type { LearningOverview } from '@/entities/learning';
import { Avatar } from '@/shared/ui';
import { countLabel, studyStreak } from '@/entities/learning';
import lightning from './lightning-streak.svg';

export function HomeTopbarActions({
  data,
  profileName = data.profile.name,
}: {
  data: LearningOverview;
  profileName?: string;
}) {
  const streak = studyStreak(data, new Date());
  const completed = data.lessons.filter((lesson) => lesson.completed).length;
  const homework = data.homework.filter((item) => !item.completed).slice(0, 3);
  return (
    <div className="home-topbar-actions">
      <a
        className="home-upgrade"
        href="https://www.mental.kg/ru#pricing"
        target="_blank"
        rel="noopener noreferrer"
      >
        Подписка
      </a>
      <Link
        className="home-topbar-stat"
        to="/"
        hash="home-streak"
        aria-label={`Серия: ${countLabel(streak, ['день', 'дня', 'дней'])}`}
      >
        <img src={lightning} width={17} height={23} alt="" />
        <span>{streak}</span>
      </Link>
      <Link
        className="home-topbar-stat home-topbar-lessons"
        to="/progress"
        aria-label={`Пройдено: ${countLabel(completed, ['урок', 'урока', 'уроков'])}`}
      >
        <BookOpen size={20} aria-hidden="true" />
        <span>{completed}</span>
      </Link>
      <Link className="home-topbar-trial" to="/probniki">
        <Gift size={20} aria-hidden="true" />
        <span>Пробный тест</span>
      </Link>
      <details
        className="home-notifications"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            event.currentTarget.open = false;
        }}
      >
        <summary aria-label="Ближайшие задания">
          <Bell size={20} aria-hidden="true" />
          {homework.length > 0 && <span className="home-notifications__dot" />}
        </summary>
        <div className="home-notifications__panel">
          <h2>Ближайшие задания</h2>
          {homework.map((item) => (
            <Link key={item.id} to="/homework" search={{ item: item.id }}>
              {item.title}
              <small>
                {item.minutes} мин · {item.questions.length} вопроса
              </small>
            </Link>
          ))}
          {homework.length === 0 && <p>Все задания выполнены.</p>}
        </div>
      </details>
      <Link
        to="/profile"
        className="platform-topbar__profile"
        aria-label={`Профиль: ${profileName}`}
      >
        <Avatar name={profileName} size={36} />
      </Link>
    </div>
  );
}
