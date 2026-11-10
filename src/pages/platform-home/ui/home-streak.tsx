import { Check, Info } from 'lucide-react';
import type { LearningOverview } from '@/entities/learning';
import { calendarDay, countLabel, studyStreak } from '../model/today-plan';
import lightning from './assets/lightning-streak.svg';

export function HomeStreak({ data }: { data: LearningOverview }) {
  const today = new Date();
  const todayKey = calendarDay(today);
  const streak = studyStreak(data, today);
  const activeDays = new Set(
    data.activity.filter((day) => day.minutes > 0).map((day) => day.date),
  );
  const completedToday = activeDays.has(todayKey);
  const precedingDays = Math.min(streak - (completedToday ? 1 : 0), 6);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - precedingDays + index,
    );
    return {
      key: calendarDay(date),
      label: new Intl.DateTimeFormat('ru', { weekday: 'short' }).format(date),
      fullLabel: new Intl.DateTimeFormat('ru', {
        day: 'numeric',
        month: 'long',
      }).format(date),
    };
  });
  return (
    <section
      className="home-streak"
      id="home-streak"
      aria-labelledby="home-streak-title"
    >
      <div className="home-streak__heading">
        <h2 id="home-streak-title">
          {countLabel(streak, ['день', 'дня', 'дней'])} подряд
        </h2>
        <details className="home-streak__info">
          <summary aria-label="Как считается серия">
            <Info size={17} aria-hidden="true" />
          </summary>
          <p>
            Серия — дни подряд с завершёнными занятиями. Чтобы продолжить её
            сегодня, завершите урок, домашку или практику.
          </p>
        </details>
      </div>
      <img className="home-streak__lightning" src={lightning} alt="" />
      <div className="home-streak__activity">
        <span>Дни занятий</span>
        <span
          className="home-streak__dots"
          aria-label={countLabel(
            days.filter((day) => activeDays.has(day.key)).length,
            ['день занятий', 'дня занятий', 'дней занятий'],
          )}
        >
          {days
            .filter((day) => activeDays.has(day.key))
            .map((day) => (
              <i key={day.key} aria-hidden="true" />
            ))}
          {!streak && <span>0</span>}
        </span>
      </div>
      <div className="home-streak__week">
        {days.map((day) => (
          <div
            className="home-streak__day"
            key={day.key}
            data-today={day.key === todayKey}
            data-done={activeDays.has(day.key)}
            aria-label={`${day.fullLabel}: ${activeDays.has(day.key) ? 'занятие завершено' : 'нет завершённых занятий'}`}
          >
            <span className="home-streak__circle">
              {activeDays.has(day.key) && (
                <Check size={18} strokeWidth={3} aria-hidden="true" />
              )}
            </span>
            <span>{day.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
