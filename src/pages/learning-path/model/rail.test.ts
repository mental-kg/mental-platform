import { expect, it } from 'vitest';
import {
  learningReads,
  learningPath,
} from '../../../../tests/fixtures/learning-path';
import type { LearnPlan, LearnMistakes } from '@/entities/learning-path';
import {
  lowForecast,
  mistakeSummary,
  newlyDone,
  plannedMinutes,
  planInfo,
  planRows,
  reasonLabels,
  scorePercent,
} from './rail';
const reads = learningReads();
const plan = reads['/learn/plan/today'] as LearnPlan;
const item = plan.items[0];
if (!item) throw new Error('Missing plan fixture');
const path = learningPath('math');
it('различает виды заданий и короткие причины', () => {
  expect(planInfo(item, [path])).toMatchObject({
    icon: 'badge-math',
    title: 'Свойства чисел',
    action: { kind: 'unit', slug: 'math-u01' },
  });
  expect(planInfo({ ...item, kind: 'review_mix' }, [path]).icon).toBe(
    'badge-warmup',
  );
  expect(reasonLabels['gap']).toBe('Пробел из диагностики');
  expect(reasonLabels['неизвестно']).toBeUndefined();
});
it('оставляет текущий шаг юнита и считает минуты для отдельных шагов', () => {
  const earlier = { ...item, status: 'done' as const },
    next = { ...item, key: 'next', step: 'mini_test' };
  const both = { ...plan, plannedMinutes: 20, items: [earlier, earlier, next] };
  expect(planRows(both.items)).toEqual([next]);
  expect(plannedMinutes(both)).toBe(10);
  expect(newlyDone(plan, both)).toEqual([item.key, item.key]);
  expect(newlyDone({ ...plan, day: '2026-11-26' }, both)).toEqual([]);
});
it('не публикует широкий прогноз и ограничивает отметки шкалы', () => {
  expect(lowForecast(0, 175)).toBe(true);
  expect(lowForecast(0, 60)).toBe(false);
  expect(lowForecast(230, 245)).toBe(false);
  expect([-1, 0, 122.5, 245, 250].map(scorePercent)).toEqual([
    0, 0, 50, 100, 100,
  ]);
});
it('считает уникальные ошибки по предметам', () => {
  const data = reads['/learn/mistakes'] as LearnMistakes;
  const group = data.groups[0];
  if (!group) throw new Error('Missing mistakes fixture');
  expect(mistakeSummary({ groups: [group, group] }, [path])).toEqual({
    count: 1,
    labels: ['Математика 1'],
  });
});
