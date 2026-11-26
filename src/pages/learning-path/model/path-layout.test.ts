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
import { pathOffset, sectionSceneIndices } from './path-layout';
import { nodeVisual } from './path-node-visual';

it('keeps the same continuous bends on desktop and at three-quarter scale on mobile', () => {
  const offsets = Array.from({ length: 9 }, (_, index) => pathOffset(index));
  expect(offsets).toEqual([0, -44, -70, -44, 0, 44, 70, 44, 0]);
  expect(pathOffset(2, true)).toBe(-52.5);
  expect(pathOffset(9, true)).toBe(-33);
});

it('keeps characters on bends without a current topic and makes room for the current character', () => {
  const units = learningPath('math').sections[0]?.units ?? [];
  expect([...sectionSceneIndices(units, 0, undefined)]).toEqual([2]);
  expect([...sectionSceneIndices(units, 0, 'math-u02')]).toEqual([1]);
  expect([...sectionSceneIndices(units.slice(0, 1), 4, undefined)]).toEqual([
    0,
  ]);
  expect([...sectionSceneIndices([], 0, undefined)]).toEqual([]);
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

it('opens the subject of the next pending plan item', () => {
  const plan = learningReads()['/learn/plan/today'] as LearnPlan;
  const item = plan.items[0];
  if (!item) throw new Error('Expected a plan item');
  expect(
    selectLearnSubject(undefined, {
      ...plan,
      items: [
        { ...item, subjectSlug: 'math', status: 'done' },
        { ...item, subjectSlug: 'grammar', status: 'pending' },
      ],
    }),
  ).toBe('grammar');
});

it('provides a label and icon for each status', () => {
  for (const state of Object.values(nodeVisual)) {
    expect(state.label.length).toBeGreaterThan(0);
    expect(state.icon).toBeDefined();
  }
  expect(nodeVisual.closed_by_test.label).toMatch(/по тесту/);
  expect(unitLocked('paused')).toBe(true);
  expect(unitLocked('needs_help')).toBe(false);
});
