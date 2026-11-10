import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { setupServer } from 'msw/node';
import {
  activityCompletionSchema,
  learningOverviewSchema,
} from '@/entities/learning';
import { learningHandlers } from './learning-handlers';
import { learningAnswerKey } from './learning-fixtures';

const server = setupServer(...learningHandlers);
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

async function call(
  session: string,
  path = '',
  method = 'GET',
  body?: unknown,
) {
  return fetch(`${location.origin}/api/learning${path}`, {
    method,
    headers: {
      Cookie: `mental_demo_session=${session}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function overview(session: string) {
  const response = await call(session);
  const body: unknown = await response.json();
  return learningOverviewSchema.parse(body);
}

describe('learning mock persistence and completion contract', () => {
  it('returns complete public content without answer keys', async () => {
    const data = await overview('public-content');
    expect(data.subjects).toHaveLength(4);
    expect(data.lessons).toHaveLength(8);
    expect(data.homework).toHaveLength(8);
    expect(data.practice).toHaveLength(4);
    expect(data.lastTest).toMatchObject({ score: 112, maxScore: 245 });
    expect(JSON.stringify(data)).not.toMatch(/correctOptionId|explanation/);
    for (const item of [...data.lessons, ...data.homework, ...data.practice]) {
      expect(item.questions).toHaveLength(3);
      for (const question of item.questions)
        expect(
          question.options.some(
            (option) =>
              option.id === learningAnswerKey[question.id]?.correctOptionId,
          ),
        ).toBe(true);
    }
  });

  it('completes a wrong attempt once, persists history/minutes and keeps the test score unchanged', async () => {
    const session = 'completion';
    const before = await overview(session);
    const item = before.homework[0];
    if (!item) throw new Error('Missing homework fixture');
    const answers = Object.fromEntries(
      item.questions.map((question) => [
        question.id,
        question.options.find(
          (option) =>
            option.id !== learningAnswerKey[question.id]?.correctOptionId,
        )?.id ?? '',
      ]),
    );
    const body = { kind: 'homework', itemId: item.id, answers };
    const responses = await Promise.all([
      call(session, '/activities/complete', 'POST', body),
      call(session, '/activities/complete', 'POST', body),
    ]);
    const firstBody: unknown = await responses[0].json();
    const secondBody: unknown = await responses[1].json();
    const result = activityCompletionSchema.parse(firstBody);
    expect(result).toMatchObject({ correct: 0, total: 3, completed: true });
    expect(secondBody).toEqual(firstBody);
    expect(result.explanations).toHaveLength(3);
    const after = await overview(session);
    expect(
      after.homework.find((homework) => homework.id === item.id)?.completed,
    ).toBe(true);
    expect(after.history).toHaveLength(before.history.length + 1);
    expect(after.activity.reduce((sum, day) => sum + day.minutes, 0)).toBe(
      before.activity.reduce((sum, day) => sum + day.minutes, 0) + item.minutes,
    );
    expect(after.lastTest).toEqual(before.lastTest);
    const correctAnswers = Object.fromEntries(
      item.questions.map((question) => [
        question.id,
        learningAnswerKey[question.id]?.correctOptionId ?? '',
      ]),
    );
    const retryBody: unknown = await (
      await call(session, '/activities/complete', 'POST', {
        ...body,
        answers: correctAnswers,
      })
    ).json();
    expect(activityCompletionSchema.parse(retryBody)).toMatchObject({
      correct: 3,
      completed: true,
    });
    const retried = await overview(session);
    expect(retried.history).toHaveLength(after.history.length);
    expect(
      retried.history.find((entry) => entry.id === `homework:${item.id}`)
        ?.correct,
    ).toBe(3);
    expect(retried.activity).toEqual(after.activity);
  });

  it('requires all valid answers and rejects nonexistent activities without changing state', async () => {
    const session = 'validation';
    const before = await overview(session);
    expect(
      (
        await call(session, '/activities/complete', 'POST', {
          kind: 'homework',
          itemId: 'math-homework-1',
          answers: {},
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await call(session, '/activities/complete', 'POST', {
          kind: 'homework',
          itemId: 'missing',
          answers: {},
        })
      ).status,
    ).toBe(404);
    const item = before.homework[0];
    if (!item) throw new Error('Missing homework fixture');
    expect(
      (
        await call(session, '/activities/complete', 'POST', {
          kind: 'homework',
          itemId: item.id,
          answers: Object.fromEntries(
            item.questions.map((question) => [question.id, 'invalid']),
          ),
        })
      ).status,
    ).toBe(422);
    expect(await overview(session)).toEqual(before);
  });

  it('saves validated profile values independently by session and preserves phone', async () => {
    const session = 'profile';
    const before = await overview(session);
    const input = {
      name: '  Алина  ',
      grade: 'graduate',
      targetScore: 210,
      dailyMinutes: 45,
    };
    expect((await call(session, '/profile', 'PUT', input)).status).toBe(200);
    expect((await overview(session)).profile).toEqual({
      ...input,
      name: 'Алина',
      phone: before.profile.phone,
    });
    expect((await overview('another-session')).profile.name).toBe('Айдана');
    expect(
      (await call(session, '/profile', 'PUT', { ...input, dailyMinutes: 0 }))
        .status,
    ).toBe(422);
    expect(
      (
        await call(session, '/profile', 'PUT', {
          ...input,
          phone: '+996000000000',
        })
      ).status,
    ).toBe(422);
  });

  it('does not acknowledge a failed storage write and permits a later safe retry', async () => {
    const session = 'storage-failure';
    const before = await overview(session);
    const input = {
      name: 'Алина',
      grade: '11',
      targetScore: 205,
      dailyMinutes: 40,
    };
    const write = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('Storage quota', 'QuotaExceededError');
      });
    expect((await call(session, '/profile', 'PUT', input)).status).toBe(503);
    write.mockRestore();
    expect((await overview(session)).profile).toEqual(before.profile);
    expect((await call(session, '/profile', 'PUT', input)).status).toBe(200);
    expect((await overview(session)).profile.name).toBe('Алина');
  });
});
