import type { LearningOverview } from './schema';
export function calendarDay(date: Date): string {
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function studyStreak(data: LearningOverview, date: Date): number {
  const activeDays = new Set(
    data.activity.filter((day) => day.minutes > 0).map((day) => day.date),
  );
  const cursor = new Date(date);
  if (!activeDays.has(calendarDay(cursor)))
    cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (activeDays.has(calendarDay(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export function countLabel(
  value: number,
  forms: readonly [string, string, string],
): string {
  const form = new Intl.PluralRules('ru').select(value);
  return `${String(value)} ${forms[form === 'one' ? 0 : form === 'few' ? 1 : 2]}`;
}
