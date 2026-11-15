import { useQuery } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { learningProgressOptions } from '@/entities/learning';
import { Button } from '@/shared/ui';
import lightning from './assets/lightning-streak.svg';

const weekday = new Intl.DateTimeFormat('ru', {
  weekday: 'short',
  timeZone: 'UTC',
});
const dayOfMonth = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function AccountStreak() {
  const progress = useQuery(learningProgressOptions());
  const data = progress.data;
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
          <p>Серия показывает, сколько дней подряд вы занимались.</p>
        </details>
      </div>
      <img
        className="account-streak__lightning"
        src={lightning}
        width="36"
        height="46"
        alt=""
      />
      {data && (
        <>
          <p>
            <strong>{data.streak.current}</strong> дн. подряд
          </p>
          <ol className="account-streak__week" aria-label="Дни занятий">
            {data.activity.map((day) => {
              const date = new Date(`${day.date}T00:00:00Z`);
              const active = day.activities > 0 || day.minutes > 0;
              return (
                <li
                  key={day.date}
                  data-today={day.date === data.today}
                  data-active={active}
                  aria-current={day.date === data.today ? 'date' : undefined}
                  aria-label={`${dayOfMonth.format(date)} — ${active ? 'было занятие' : 'без занятий'}`}
                >
                  <span className="account-streak__circle" aria-hidden="true" />
                  <span>{weekday.format(date)}</span>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {progress.isPending && <p role="status">Загружаем серию…</p>}
      {progress.isError && (
        <div role="alert">
          <p>Не удалось загрузить серию.</p>
          <Button variant="outline" onClick={() => void progress.refetch()}>
            Повторить
          </Button>
        </div>
      )}
    </section>
  );
}
