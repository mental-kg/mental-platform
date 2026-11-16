import type { AccountAttempt } from '@/entities/diagnostic';

export type ScorePoint = {
  id: string;
  at: string;
  score: number;
  variant: AccountAttempt['variant'];
};

export function scoreSeries(attempts: AccountAttempt[]): ScorePoint[] {
  const points = new Map<string, ScorePoint>();
  for (const attempt of attempts) {
    if (
      attempt.status !== 'completed' ||
      !attempt.completed_at ||
      !attempt.score
    )
      continue;
    const score = attempt.score.points;
    if (score < 0 || score > 245) continue;
    points.set(attempt.id, {
      id: attempt.id,
      at: attempt.completed_at,
      score,
      variant: attempt.variant,
    });
  }
  return [...points.values()]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(-20);
}

export function scoreDifference(points: ScorePoint[]) {
  const previous = points.at(-2);
  const last = points.at(-1);
  return previous && last ? last.score - previous.score : null;
}
