import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { setupServer } from 'msw/node';
import { attemptSchema, resultSchema } from '@/entities/exam-attempt';
import { questionsSchema } from '@/entities/question';
import { handlers } from '@/app/mocks/handlers';
const server = setupServer(...handlers);
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});
async function call(
  path: string,
  session: string,
  method = 'GET',
  body?: unknown,
  key?: string,
) {
  return fetch(`${location.origin}/api${path}`, {
    method,
    headers: {
      Cookie: `mental_demo_session=${session}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function create(session: string, key = crypto.randomUUID()) {
  const response = await call('/exams/ort/attempts', session, 'POST', {}, key);
  expect(response.status).toBeLessThan(300);
  const data: unknown = await response.json();
  return attemptSchema.parse(data);
}
describe('proposed MSW protocol', () => {
  it('rejects late answers and completes with accepted answers only', async () => {
    const session = crypto.randomUUID();
    const attempt = await create(session);
    expect(
      (
        await call(`/attempts/${attempt.id}/answers/q1`, session, 'PUT', {
          optionId: 'b',
          sequence: 1,
        })
      ).status,
    ).toBe(200);
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(attempt.expiresAt) + 1);
    expect(
      (
        await call(`/attempts/${attempt.id}/answers/q2`, session, 'PUT', {
          optionId: 'c',
          sequence: 1,
        })
      ).status,
    ).toBe(410);
    const response = await call(
      `/attempts/${attempt.id}/finish`,
      session,
      'POST',
      { expectedSequences: {} },
      crypto.randomUUID(),
    );
    const data: unknown = await response.json();
    expect(resultSchema.parse(data).answered).toBe(1);
  });
  it('deduplicates creation, hides answer keys, enforces versions and returns one result', async () => {
    const session = crypto.randomUUID();
    const key = crypto.randomUUID();
    const attempt = await create(session, key);
    expect((await create(session, key)).id).toBe(attempt.id);
    expect((await create(session)).id).toBe(attempt.id);
    const questionsResponse = await call(
      `/attempts/${attempt.id}/questions`,
      session,
    );
    const questions: unknown = await questionsResponse.json();
    expect(questionsSchema.parse(questions)).toHaveLength(6);
    expect(JSON.stringify(questions)).not.toMatch(/correct|answerKey/);
    const answerPath = `/attempts/${attempt.id}/answers/q1`;
    expect(
      (await call(answerPath, session, 'PUT', { optionId: 'b', sequence: 2 }))
        .status,
    ).toBe(200);
    expect(
      (await call(answerPath, session, 'PUT', { optionId: 'b', sequence: 2 }))
        .status,
    ).toBe(200);
    expect(
      (await call(answerPath, session, 'PUT', { optionId: 'a', sequence: 1 }))
        .status,
    ).toBe(409);
    expect(
      (await call(answerPath, session, 'PUT', { optionId: 'a', sequence: 2 }))
        .status,
    ).toBe(409);
    expect(
      (
        await call(
          `/attempts/${attempt.id}/finish`,
          session,
          'POST',
          { expectedSequences: { q1: 3 } },
          crypto.randomUUID(),
        )
      ).status,
    ).toBe(409);
    const finish = await call(
      `/attempts/${attempt.id}/finish`,
      session,
      'POST',
      { expectedSequences: { q1: 2 } },
      crypto.randomUUID(),
    );
    const payload: unknown = await finish.json();
    const result = resultSchema.parse(payload);
    expect(result.correct).toBe(1);
    const repeated = await call(
      `/attempts/${attempt.id}/finish`,
      session,
      'POST',
      { expectedSequences: {} },
      crypto.randomUUID(),
    );
    expect(await repeated.json()).toEqual(result);
    expect(
      (await call(answerPath, session, 'PUT', { optionId: 'a', sequence: 3 }))
        .status,
    ).toBe(410);
  });
  it('does not treat the attempt UUID as authorization', async () => {
    const attempt = await create(crypto.randomUUID());
    const stranger = crypto.randomUUID();
    for (const suffix of ['', '/questions', '/result'])
      expect(
        (await call(`/attempts/${attempt.id}${suffix}`, stranger)).status,
      ).toBe(404);
    expect(
      (await fetch(`${location.origin}/api/exams/ort/active-attempt`)).status,
    ).toBe(401);
  });
});
