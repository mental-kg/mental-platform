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

import { calendarDay } from '@/entities/learning';
export { calendarDay, studyStreak, countLabel } from '@/entities/learning';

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
