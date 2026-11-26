import { it, expect } from 'vitest';
import { learningPath } from '../../../../tests/fixtures/learning-path';
import { claimPathUnlock, findPathUnlock } from './path-unlock';

it('animates only confirmed transitions between snapshots, including section tests', () => {
  const before = learningPath('math', 'mini_test'),
    after = learningPath('math', 'closed');
  const pending = { before, closed: 'math-u01', previousStep: 'mini_test' };
  expect(findPathUnlock(pending, before)).toBeNull();
  expect(findPathUnlock(pending, after)).toEqual({
    closed: 'math-u01',
    next: 'math-u02',
  });
  expect(findPathUnlock({ ...pending, before: after }, after)).toBeNull();
  const section = after.sections[0];
  if (!section) throw Error('No test section');
  section.sectionTest.status = 'test_available';
  expect(findPathUnlock(pending, after)).toEqual({
    closed: 'math-u01',
    next: 'section:math-s1',
  });
});

it('claims each completed unit once per browser session and keeps different units independent', () => {
  const contents = new Map<string, string>();
  const storage = {
    getItem: (key: string) => contents.get(key) ?? null,
    setItem: (key: string, value: string) => {
      contents.set(key, value);
    },
  };
  expect(claimPathUnlock('math-u01', storage)).toBe(true);
  expect(claimPathUnlock('math-u01', storage)).toBe(false);
  expect(claimPathUnlock('math-u02', storage)).toBe(true);
});
