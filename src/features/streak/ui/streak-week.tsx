import { Check } from 'lucide-react';
import { longDate, toUtcDate, type Streak } from '../model/streak';

const weekday = new Intl.DateTimeFormat('ru', {
  weekday: 'short',
  timeZone: 'UTC',
});

export function StreakWeek({
  days,
  celebrating = false,
}: {
  days: Streak['week'];
  celebrating?: boolean;
}) {
  const today = days.at(-1)?.date;
  return (
    <ol className="streak-week" role="list" aria-label="Последние семь дней">
      {days.map((day) => {
        const date = toUtcDate(day.date);
        return (
          <li
            key={day.date}
            data-today={day.date === today}
            data-done={day.done}
            data-celebrating={celebrating && day.date === today}
            aria-current={day.date === today ? 'date' : undefined}
            aria-label={`${longDate.format(date)} — ${day.done ? 'было занятие' : 'без занятий'}`}
          >
            <span>{weekday.format(date)}</span>
            <span className="streak-week__dot" aria-hidden="true">
              {day.done && <Check size={14} strokeWidth={2.75} />}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
