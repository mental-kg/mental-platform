import { useState } from 'react';
import { cn } from '@/shared/lib/classes';
import { NativeSelect } from './native-select';

const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (year: number, month: number) =>
  new Date(Date.UTC(year || 2000, month, 0)).getUTCDate();

function split(value: string) {
  const [year = '', month = '', day = ''] =
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)?.slice(1) ?? [];
  return {
    year,
    month: month ? String(Number(month)) : '',
    day: day ? String(Number(day)) : '',
  };
}

export interface DateSelectProps {
  label: string;
  /** ISO date YYYY-MM-DD, or '' while not fully chosen. */
  value: string;
  onChange: (value: string) => void;
  /** First and last year in the list. */
  fromYear: number;
  toYear: number;
  /** Newest year first (birth dates) or oldest first (upcoming dates). */
  newestFirst?: boolean;
  error?: string | undefined;
  hint?: string | undefined;
  disabled?: boolean | undefined;
  className?: string;
}

/**
 * Дата из трёх своих выпадающих списков (день, месяц, год) вместо системного
 * календаря браузера: системный календарь выглядит по-разному и на компьютере
 * открывается не там, где поле.
 */
export function DateSelect({
  label,
  value,
  onChange,
  fromYear,
  toYear,
  newestFirst = false,
  error,
  hint,
  disabled = false,
  className,
}: DateSelectProps) {
  const [parts, setParts] = useState(() => split(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (value) setParts(split(value));
  }

  const yearItems = Array.from({ length: toYear - fromYear + 1 }, (_, i) =>
    String(fromYear + i),
  );
  if (newestFirst) yearItems.reverse();
  const maxDay = daysIn(Number(parts.year), Number(parts.month) || 1);
  const update = (patch: Partial<typeof parts>) => {
    const next = { ...parts, ...patch };
    const limit = daysIn(Number(next.year), Number(next.month) || 1);
    if (next.day && Number(next.day) > limit) next.day = String(limit);
    setParts(next);
    const full =
      next.year && next.month && next.day
        ? `${next.year}-${pad(Number(next.month))}-${pad(Number(next.day))}`
        : '';
    setLastValue(full);
    onChange(full);
  };

  return (
    <fieldset
      className={cn('date-select', className)}
      disabled={disabled}
      aria-invalid={Boolean(error)}
    >
      <legend className="dropdown-label">{label}</legend>
      <div className="date-select-row">
        <NativeSelect
          label="День"
          hideLabel
          autoComplete="bday-day"
          className="date-select-day"
          placeholder="День"
          value={parts.day}
          disabled={disabled}
          invalid={Boolean(error)}
          options={Array.from({ length: maxDay }, (_, i) => ({
            value: String(i + 1),
            label: String(i + 1),
          }))}
          onValueChange={(day) => {
            update({ day });
          }}
        />
        <NativeSelect
          label="Месяц"
          hideLabel
          autoComplete="bday-month"
          className="date-select-month"
          placeholder="Месяц"
          value={parts.month}
          disabled={disabled}
          invalid={Boolean(error)}
          options={MONTHS.map((name, i) => ({
            value: String(i + 1),
            label: name,
          }))}
          onValueChange={(month) => {
            update({ month });
          }}
        />
        <NativeSelect
          label="Год"
          hideLabel
          autoComplete="bday-year"
          className="date-select-year"
          placeholder="Год"
          value={parts.year}
          disabled={disabled}
          invalid={Boolean(error)}
          options={yearItems.map((year) => ({ value: year, label: year }))}
          onValueChange={(year) => {
            update({ year });
          }}
        />
      </div>
      {(error || hint) && (
        <p
          className={error ? 'field-error' : 'field-hint'}
          role={error ? 'alert' : undefined}
        >
          {error ?? hint}
        </p>
      )}
    </fieldset>
  );
}
