import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';
import { setupServer } from 'msw/node';
import {
  studyPlanSchema,
  planResultSchema,
  planQueue,
  isComplete,
} from '@/entities/study-plan';
import { studyPlanHandlers } from './study-plan-handlers';

const server = setupServer(...studyPlanHandlers);
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(() => {
  server.close();
});
async function get() {
  const response = await fetch(`${location.origin}/auth-api/study-plan`);
  expect(response.status).toBe(200);
  return studyPlanSchema.parse(await response.json());
}
function post(
  revision: number,
  taskId: string,
  answers: Record<string, string> = {},
) {
  return fetch(`${location.origin}/auth-api/study-plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision, taskId, answers }),
  });
}
it('shares durable task progress across daily, weekly and unit plans without exposing answer keys', async () => {
  const initial = await get();
  expect(JSON.stringify(initial)).not.toContain('explanation');
  const response = await post(initial.revision, 'plan-fraction-practice', {
    quarter: 'b',
    thirds: 'c',
  });
  const result = planResultSchema.parse(await response.json());
  expect(result.complete).toBe(true);
  const restored = await get();
  for (const mission of ['daily', 'weekly', 'fractions', 'all']) {
    expect(
      planQueue(restored, mission)
        .filter(isComplete)
        .map((task) => task.id),
    ).toEqual(['plan-fraction-practice']);
  }
  const retry = planResultSchema.parse(
    await (
      await post(restored.revision, 'plan-fraction-practice', {
        quarter: 'a',
        thirds: 'a',
      })
    ).json(),
  );
  expect(retry.complete).toBe(false);
  expect(
    retry.plan.tasks.find((task) => task.id === 'plan-fraction-practice')
      ?.status,
  ).toBe('proficient');
});
it('records partial understanding, rejects incomplete answers and stale/double submissions', async () => {
  const initial = await get();
  expect(
    (await post(initial.revision, 'plan-fraction-practice', { quarter: 'b' }))
      .status,
  ).toBe(422);
  const responses = await Promise.all([
    post(initial.revision, 'plan-fraction-practice', {
      quarter: 'b',
      thirds: 'a',
    }),
    post(initial.revision, 'plan-fraction-practice', {
      quarter: 'b',
      thirds: 'a',
    }),
  ]);
  expect(responses.map((response) => response.status).sort()).toEqual([
    200, 409,
  ]);
  const restored = await get();
  expect(
    restored.tasks.find((task) => task.id === 'plan-fraction-practice')?.status,
  ).toBe('familiar');
  expect(restored.revision).toBe(initial.revision + 1);
});
it('does not acknowledge storage failure or erase corrupted progress', async () => {
  const initial = await get();
  const write = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
  expect((await post(initial.revision, 'plan-fraction-theory')).status).toBe(
    503,
  );
  write.mockRestore();
  expect(await get()).toEqual(initial);
  localStorage.setItem('mental-study-plan-preview:v1', 'broken');
  expect((await fetch(`${location.origin}/auth-api/study-plan`)).status).toBe(
    503,
  );
  expect(localStorage.getItem('mental-study-plan-preview:v1')).toBe('broken');
});
it('prioritizes overdue work and shares the same task IDs when filtering by subject', async () => {
  const plan = await get();
  plan.today = '2026-11-11';
  plan.tasks.forEach((task, index) => {
    task.due =
      ['2026-11-12', '2026-11-09', '2026-11-11', '2026-11-19'][index % 4] ??
      '2026-11-11';
  });
  const queue = planQueue(plan, 'daily', 'Математика');
  expect(queue.map((task) => task.id)).toEqual([
    'plan-fraction-practice',
    'plan-fraction-theory',
  ]);
});

it('checks one answer without changing progress, rejects foreign questions, and exposes illustrated theory without keys', async () => {
  const initial = await get();
  expect(
    initial.tasks.find((task) => task.kind === 'theory')?.theory,
  ).toHaveLength(3);
  const check = (questionId: string, answer: string) =>
    fetch(`${location.origin}/auth-api/study-plan/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId: 'plan-fraction-practice',
        questionId,
        answer,
      }),
    });
  const wrong = await check('quarter', 'a');
  expect(await wrong.json()).toMatchObject({
    correct: false,
    questionId: 'quarter',
  });
  const right = await check('quarter', 'b');
  expect(await right.json()).toMatchObject({
    correct: true,
    questionId: 'quarter',
  });
  expect((await check('discount', 'b')).status).toBe(422);
  expect((await check('quarter', 'unknown')).status).toBe(422);
  expect(await get()).toEqual(initial);
});
