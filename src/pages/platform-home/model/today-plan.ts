import type {
  LearningKind,
  LearningOverview,
  LearningSubjectId,
} from '@/entities/learning';

export type TodayTask = {
  id: string;
  key: string;
  kind: LearningKind;
  subjectId: LearningSubjectId;
  title: string;
  minutes: number;
  questionCount: number;
  completed: boolean;
};

export function calendarDay(date: Date): string {
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function buildTodayPlan(
  data: LearningOverview,
  date: Date,
): TodayTask[] {
  const today = calendarDay(date);
  const groups = [
    {
      kind: 'homework' as const,
      items: [...data.homework].sort((a, b) =>
        a.dueDate.localeCompare(b.dueDate),
      ),
    },
    { kind: 'lesson' as const, items: data.lessons },
    { kind: 'practice' as const, items: data.practice },
  ];

  return groups.flatMap(({ kind, items }) => {
    const item = items.find((candidate) => {
      const completion = data.history.find(
        (entry) => entry.id === `${kind}:${candidate.id}`,
      );
      if (completion)
        return calendarDay(new Date(completion.completedAt)) === today;
      return !('completed' in candidate && candidate.completed);
    });
    if (!item) return [];
    return [
      {
        id: item.id,
        key: `${kind}:${item.id}`,
        kind,
        subjectId: item.subjectId,
        title: item.title,
        minutes: item.minutes,
        questionCount: item.questions.length,
        completed: data.history.some(
          (entry) => entry.id === `${kind}:${item.id}`,
        ),
      },
    ];
  });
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
