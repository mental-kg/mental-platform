import { expect, it } from 'vitest';
import type { AccountAttempt } from '@/entities/diagnostic';
import { scoreDifference, scoreSeries } from './score-series';

function attempt(index: number): AccountAttempt {
  const date = '2026-11-' + String(index).padStart(2, '0') + 'T10:00:00Z';
  return {
    id: String(index),
    status: 'completed',
    variant: 'short',
    started_at: date,
    completed_at: date,
    score: { points: index * 5, score_kind: 'training_estimate' },
  };
}

it('displays the most recent 20 scored attempts in chronological order', () => {
  const attempts = Array.from({ length: 22 }, (_, i) =>
    attempt(i + 1),
  ).reverse();
  const inProgress: AccountAttempt = {
    ...attempt(24),
    status: 'in_progress',
    completed_at: null,
    score: null,
  };
  const points = scoreSeries([
    inProgress,
    ...attempts,
    attempt(22),
    { ...attempt(23), score: null },
  ]);
  expect(points).toHaveLength(20);
  expect(points[0]?.id).toBe('3');
  expect(points.at(-1)?.id).toBe('22');
  expect(scoreDifference(points)).toBe(5);
  expect(scoreDifference(points.slice(0, 1))).toBeNull();
});
