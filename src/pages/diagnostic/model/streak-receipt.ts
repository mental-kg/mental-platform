import type { QueryClient } from '@tanstack/react-query';
import { refreshMistakeReview } from '@/entities/learning-path';
import { refreshStreak } from '@/features/streak';
import type { StreakChange } from '@/shared/lib/streak-change';

const bishkekDate = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Bishkek',
});

export const examStreakKey = (attemptId: string) =>
  ['streak-exam-receipt', attemptId] as const;

export function rememberExamStreak(
  client: QueryClient,
  attemptId: string,
  change: StreakChange,
  serverNow: string,
) {
  refreshStreak(client);
  refreshMistakeReview(client);
  if (
    change.extendedToday &&
    change.date === bishkekDate.format(new Date(serverNow))
  ) {
    client.setQueryData<StreakChange | null>(
      examStreakKey(attemptId),
      (previous) => (previous === undefined ? change : previous),
    );
  }
}
