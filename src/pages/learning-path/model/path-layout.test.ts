import { expect, it } from 'vitest';
import {
  learningPath,
  learningReads,
} from '../../../../tests/fixtures/learning-path';
import {
  currentLearnUnit,
  selectLearnSubject,
  unitLocked,
  type LearnPlan,
} from '@/entities/learning-path';
import { nodeState, pathOffset } from './path-layout';

it('places the nodes in a repeating desktop and mobile sequence', () => {
  const offsets = Array.from({ length: 9 }, (_, index) => pathOffset(index));
  expect(offsets.map(({ wide }) => wide)).toEqual([
    0, -60, -90, -60, 0, 60, 90, 60, 0,
  ]);
  expect(offsets.map(({ narrow }) => narrow)).toEqual([
    0, -26, -40, -26, 0, 26, 40, 26, 0,
  ]);
});

it('uses the requested subject, a server plan subject, or math', () => {
  const plan = learningReads()['/learn/plan/today'] as LearnPlan;
  const items = plan.items.map((item) => ({
    ...item,
    subjectSlug: 'reading' as const,
  }));
  expect(selectLearnSubject(undefined, { ...plan, items })).toBe('reading');
  expect(selectLearnSubject('grammar', plan)).toBe('grammar');
  expect(selectLearnSubject('unknown', plan)).toBe('math');
  expect(selectLearnSubject(undefined, undefined)).toBe('math');
  expect(currentLearnUnit(learningPath('math', 'closed'), plan)?.slug).toBe(
    'math-u02',
  );
});

it('provides a label and icon for each status', () => {
  for (const state of Object.values(nodeState)) {
    expect(state.label.length).toBeGreaterThan(0);
    expect(state.Icon).toBeDefined();
  }
  expect(nodeState.closed_by_test.label).toMatch(/по тесту/);
  expect(unitLocked('paused')).toBe(true);
  expect(unitLocked('needs_help')).toBe(false);
});
