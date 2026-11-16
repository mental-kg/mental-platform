import { expect, it } from 'vitest';
import type { AccountAttempt } from '@/entities/diagnostic';
import type { PlanTask, StudyPlan } from '@/entities/study-plan';
import { nextPlanTask } from './next-plan-task';
import { scoreDifference, scoreSeries } from './score-series';

function task(id: string, due: string, status: PlanTask['status']): PlanTask {
  return {
    id,
    due,
    status,
    title: id,
    body: '',
    subject: 'math',
    unitId: 'unit',
    kind: 'exercise',
    minutes: 1,
    questions: [],
    theory: [],
  };
}

it('selects the earliest unfinished task and leaves a completed plan without a next action', () => {
  const completed = task('complete', '2026-11-13', 'proficient');
  const next = task('next', '2026-11-15', 'familiar');
  const later = task('later', '2026-11-18', 'new');
  const plan: StudyPlan = {
    today: next.due,
    revision: 1,
    units: [],
    tasks: [later, next, completed],
  };
  expect(nextPlanTask(plan)).toBe(next);
  expect(nextPlanTask({ ...plan, tasks: [completed] })).toBeUndefined();
});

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
