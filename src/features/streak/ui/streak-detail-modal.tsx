import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/shared/ui';
import {
  dayCount,
  longDate,
  milestones,
  streakCalendarOptions,
  streakStatus,
  toUtcDate,
  type Streak,
} from '../model/streak';
import { StreakEmblem } from './flame-icon';
import { StreakCount } from './streak-count';

const monthFormat = new Intl.DateTimeFormat('ru', {
  month: 'long',
  year: 'numeric',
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
        role="list"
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
  const caption =
    next === undefined
      ? 'Все рубежи пройдены.'
      : `До цели ещё ${dayCount(next - current)}.`;
  return (
    <section className="streak-milestone" aria-label="Цель серии">
      <div className="streak-milestone__heading">
        <h3>Цель серии</h3>
        {next !== undefined && <span>{dayCount(next)} подряд</span>}
      </div>
      <div
        className="streak-milestone__track"
        role="progressbar"
        aria-label="Прогресс к цели серии"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
        aria-valuetext={caption}
      >
        <span style={{ width: `${String(value)}%` }} />
      </div>
      <p>{caption}</p>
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
      <div className="streak-details__calendar">
        <div className="streak-details__months">
          <h3 aria-live="polite">{monthFormat.format(date)}</h3>
          <div className="streak-details__month-actions">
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
            today={today}
            month={month}
            activeDates={calendar.data.activeDates}
          />
        )}
        <dl className="streak-details__stats">
          <div>
            <dt>Дни занятий за месяц</dt>
            <dd>{calendar.data?.activeDaysCount ?? '—'}</dd>
          </div>
          <div>
            <dt>Лучшая серия</dt>
            <dd>{dayCount(data.best)}</dd>
          </div>
        </dl>
      </div>
      <StreakMilestone current={data.current} />
    </div>
  );
}

export function StreakDetailModal({ data }: { data: Streak }) {
  const today = data.week.at(-1)?.date;
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay streak-overlay" />
      <Dialog.Content className="dialog-content streak-details">
        <div className="streak-details__heading">
          <Dialog.Title>Серия занятий</Dialog.Title>
          <Dialog.Close className="material-action" aria-label="Закрыть">
            <X size={20} aria-hidden="true" />
          </Dialog.Close>
        </div>
        <div className="streak-details__summary" data-lit={data.doneToday}>
          <div>
            <StreakCount value={data.current} />
            <Dialog.Description className="streak-details__status">
              {streakStatus(data)}
            </Dialog.Description>
          </div>
          <StreakEmblem lit={data.doneToday} />
        </div>
        {today && <MonthDetails data={data} today={today} />}
      </Dialog.Content>
    </Dialog.Portal>
  );
}
