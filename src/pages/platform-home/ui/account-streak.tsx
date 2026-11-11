import { useState } from 'react';
import { Info } from 'lucide-react';
import lightning from './assets/lightning-streak.svg';

// The account API does not expose streaks or savers yet. Unknown is not zero.
export function AccountStreak() {
  const [today] = useState(() => new Date());
  const days = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + offset,
    );
    return {
      label: new Intl.DateTimeFormat('ru', { weekday: 'short' }).format(date),
      fullLabel: new Intl.DateTimeFormat('ru', {
        day: 'numeric',
        month: 'long',
      }).format(date),
    };
  });
  return (
    <section
      className="home-rail-card account-streak"
      id="home-streak"
      aria-labelledby="account-streak-title"
    >
      <div className="account-streak__heading">
        <h2 id="account-streak-title">Серия занятий</h2>
        <details className="account-streak__info">
          <summary aria-label="О серии занятий">
            <Info size={16} aria-hidden="true" />
          </summary>
          <p>
            Учёт серии пока недоступен. Когда он появится, здесь будут дни
            занятий подряд и защита серии.
          </p>
        </details>
      </div>
      <img
        className="account-streak__lightning"
        src={lightning}
        width="36"
        height="46"
        alt=""
      />
      <p className="account-streak__savers">
        Защита серии <span aria-label="Данные недоступны">—</span>
      </p>
      <ol
        className="account-streak__week"
        aria-label="Дни занятий: данные пока недоступны"
      >
        {days.map((day, index) => (
          <li
            key={day.fullLabel}
            data-today={index === 0}
            aria-current={index === 0 ? 'date' : undefined}
            aria-label={`${day.fullLabel}: нет данных`}
          >
            <span className="account-streak__circle" aria-hidden="true" />
            <span>{day.label}</span>
          </li>
        ))}
      </ol>
      <p className="account-streak__unavailable">Учёт серии пока недоступен</p>
    </section>
  );
}
