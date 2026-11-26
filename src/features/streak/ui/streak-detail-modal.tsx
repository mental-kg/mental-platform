import { useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/shared/ui';
import {
  dayCount,
  longDate,
  milestones,
  streakCalendarOptions,
  toUtcDate,
  type Streak,
} from '../model/streak';
import { FlameIcon } from './flame-icon';

const monthFormat = new Intl.DateTimeFormat('ru', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthName = new Intl.DateTimeFormat('ru', {
  month: 'long',
  timeZone: 'UTC',
});
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function monthAt(month: string, shift: number) {
  const date = toUtcDate(month + '-01');
  date.setUTCMonth(date.getUTCMonth() + shift);
  return date;
}

function Calendar({
  today,
  month,
  activeDates,
}: {
  today: string;
  month: string;
  activeDates: string[];
}) {
  const active = new Set(activeDates);
  const first = monthAt(month, 0);
  const offset = (first.getUTCDay() + 6) % 7;
  const last = monthAt(month, 1);
  last.setUTCDate(0);
  const days = Array.from(
    { length: last.getUTCDate() },
    (_, i) => month + '-' + String(i + 1).padStart(2, '0'),
  );
  return (
    <div className="streak-calendar">
      <div className="streak-calendar__weekdays" aria-hidden="true">
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <ol
        className="streak-calendar__grid"
        aria-label={monthFormat.format(first)}
      >
        {weekdays.slice(0, offset).map((weekday) => (
          <li aria-hidden="true" key={weekday} />
        ))}
        {days.map((day, index) => {
          const column = (index + offset) % 7;
          const done = active.has(day);
          return (
            <li
              className="streak-calendar__day"
              key={day}
              data-done={done}
              data-start={column === 0 || !active.has(days[index - 1] ?? '')}
              data-end={column === 6 || !active.has(days[index + 1] ?? '')}
              data-future={day > today}
              aria-current={day === today ? 'date' : undefined}
              aria-label={`${longDate.format(toUtcDate(day))} — ${done ? 'было занятие' : day > today ? 'будущий день' : 'без занятий'}`}
              style={
                {
                  '--streak-day-delay': `${String(index * 30)}ms`,
                } as CSSProperties
              }
            >
              <span>{index + 1}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StreakMilestone({ current }: { current: number }) {
  const nextIndex = milestones.findIndex((value) => value > current);
  const next = milestones[nextIndex];
  const start = milestones[nextIndex - 1] ?? 0;
  const value =
    next === undefined ? 100 : ((current - start) / (next - start)) * 100;
  return (
    <section className="streak-milestone" aria-label="Цель серии">
      <h3>Цель серии</h3>
      <div
        className="streak-milestone__track"
        role="progressbar"
        aria-label="Следующий рубеж серии"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
      >
        <span style={{ width: `${String(value)}%` }} />
      </div>
      {next !== undefined && (
        <div className="streak-milestone__marks" aria-hidden="true">
          <span>{start}</span>
          <span>{next}</span>
        </div>
      )}
      <p>
        {next === undefined
          ? 'Последний рубеж пройден!'
          : `До серии в ${dayCount(next)} — ещё ${dayCount(next - current)}.`}
      </p>
    </section>
  );
}

function MonthDetails({ data, today }: { data: Streak; today: string }) {
  const currentMonth = today.slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const calendar = useQuery(streakCalendarOptions(month));
  const date = monthAt(month, 0);
  const move = (offset: number) => {
    setMonth(monthAt(month, offset).toISOString().slice(0, 7));
  };
  return (
    <div className="streak-details__body">
      <dl className="streak-details__stats">
        <div>
          <dt>Дни занятий · {monthName.format(date)}</dt>
          <dd>{calendar.data?.activeDaysCount ?? '—'}</dd>
        </div>
        <div>
          <dt>Лучшая серия</dt>
          <dd>{dayCount(data.best)}</dd>
        </div>
      </dl>
      <div className="streak-details__months">
        <button
          type="button"
          className="material-action"
          aria-label="Предыдущий месяц"
          onClick={() => {
            move(-1);
          }}
          disabled={month <= '2000-01'}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h3 aria-live="polite">{monthFormat.format(date)}</h3>
        <button
          type="button"
          className="material-action"
          aria-label="Следующий месяц"
          onClick={() => {
            move(1);
          }}
          disabled={month >= currentMonth}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      {calendar.isPending ? (
        <p className="streak-details__message" role="status">
          Загружаем календарь…
        </p>
      ) : calendar.isError ? (
        <div className="streak-details__message">
          <p role="alert">Календарь временно недоступен.</p>
          <Button variant="outline" onClick={() => void calendar.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <Calendar
          key={month}
          today={today}
          month={month}
          activeDates={calendar.data.activeDates}
        />
      )}
      <StreakMilestone current={data.current} />
    </div>
  );
}

export function StreakDetailModal({ data }: { data: Streak }) {
  const today = data.week.at(-1)?.date;
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay streak-overlay" />
      <Dialog.Content
        className="dialog-content streak-theme streak-details"
        aria-describedby={undefined}
      >
        <header className="streak-details__header" data-lit={data.doneToday}>
          <div>
            <Dialog.Title>Серия занятий</Dialog.Title>
            <p>{dayCount(data.current)} подряд</p>
          </div>
          <FlameIcon lit={data.doneToday} size={64} />
          <Dialog.Close className="material-action" aria-label="Закрыть">
            <X size={20} aria-hidden="true" />
          </Dialog.Close>
        </header>
        {today && <MonthDetails data={data} today={today} />}
      </Dialog.Content>
    </Dialog.Portal>
  );
}
