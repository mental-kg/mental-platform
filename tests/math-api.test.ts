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
import {
  mathAttemptSchema,
  mathAnswerSchema,
  mathResultSchema,
} from '@/entities/exam-attempt';
import { comparisonQuestionsSchema } from '@/entities/question';
import { handlers } from '@/app/mocks/handlers';
import {
  mathDataset,
  mathQuestions,
  scoreMath,
} from '@/app/mocks/math-fixtures';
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
  return fetch(`${location.origin}/api/v1${path}`, {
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
  const response = await call(
    '/exam-attempts',
    session,
    'POST',
    { examId: 'ort-math-part1', locale: 'ru' },
    key,
  );
  const payload: unknown = await response.json();
  return mathAttemptSchema.parse(payload);
}
async function answer(
  session: string,
  id: string,
  order: number,
  selectedOption: string,
  sequence: number,
) {
  const questionId = `ort-math-comparison-demo-${String(order).padStart(2, '0')}`;
  const key = `${id}:${questionId}:${String(sequence)}`;
  return call(
    `/exam-attempts/${id}/answers/${questionId}`,
    session,
    'PUT',
    {
      questionId,
      selectedOption,
      clientSequence: sequence,
      idempotencyKey: key,
    },
    key,
  );
}
describe('30-question math contract', () => {
  it('validates the supplied original bank and public/private separation', () => {
    expect(comparisonQuestionsSchema.parse(mathQuestions)).toHaveLength(30);
    expect(mathDataset.questions.map((q) => q.correctOption).join('')).toBe(
      'BACDCCABADADABDCBCCDCBDABBDABA',
    );
    expect(mathDataset.questions.filter((q) => q.diagram)).toHaveLength(1);
    expect(JSON.stringify(mathQuestions)).not.toMatch(
      /correctOption|explanationRu/,
    );
    expect(
      comparisonQuestionsSchema.safeParse([
        ...mathQuestions.slice(1),
        mathQuestions[29],
      ]).success,
    ).toBe(false);
  });
  it('deduplicates start, hides result, enforces correction budget and idempotent finish', async () => {
    const session = crypto.randomUUID();
    const key = crypto.randomUUID();
    const attempt = await create(session, key);
    const id = attempt.attemptId;
    expect((await create(session, key)).attemptId).toBe(id);
    expect(Date.parse(attempt.deadlineAt) - Date.parse(attempt.startedAt)).toBe(
      1800000,
    );
    expect((await call(`/exam-attempts/${id}/result`, session)).status).toBe(
      409,
    );
    const publicPayload: unknown = await (
      await call(`/exam-attempts/${id}/questions`, session)
    ).json();
    expect(comparisonQuestionsSchema.parse(publicPayload)).toHaveLength(30);
    expect(JSON.stringify(publicPayload)).not.toMatch(
      /correctOption|explanationRu/,
    );
    expect((await answer(session, id, 1, 'A', 1)).status).toBe(200);
    const corrected: unknown = await (
      await answer(session, id, 1, 'B', 2)
    ).json();
    expect(mathAnswerSchema.parse(corrected).remainingCorrections).toBe(0);
    expect((await answer(session, id, 1, 'B', 2)).status).toBe(200);
    expect((await answer(session, id, 1, 'D', 2)).status).toBe(409);
    expect((await answer(session, id, 1, 'A', 1)).status).toBe(409);
    expect((await answer(session, id, 1, 'D', 3)).status).toBe(422);
    expect((await answer(session, id, 4, 'D', 1)).status).toBe(200);
    expect(
      (
        await call(
          `/exam-attempts/${id}/submit`,
          session,
          'POST',
          { expectedSequences: { [mathQuestions[1]?.id ?? '']: 1 } },
          crypto.randomUUID(),
        )
      ).status,
    ).toBe(409);
    const resultPayload: unknown = await (
      await call(
        `/exam-attempts/${id}/submit`,
        session,
        'POST',
        { expectedSequences: {} },
        crypto.randomUUID(),
      )
    ).json();
    const result = mathResultSchema.parse(resultPayload);
    expect(result).toMatchObject({
      correctCount: 2,
      wrongCount: 0,
      skippedCount: 28,
      answeredCount: 2,
      accuracyPct: 6.7,
    });
    expect(
      await (
        await call(
          `/exam-attempts/${id}/submit`,
          session,
          'POST',
          { expectedSequences: {} },
          crypto.randomUUID(),
        )
      ).json(),
    ).toEqual(result);
    expect((await answer(session, id, 2, 'A', 1)).status).toBe(410);
    expect((await create(session)).attemptId).not.toBe(id);
  });
  it('expires on the server without a client submit and refuses late answers', async () => {
    const session = crypto.randomUUID();
    const attempt = await create(session);
    await answer(session, attempt.attemptId, 1, 'B', 1);
    vi.spyOn(Date, 'now').mockReturnValue(
      Date.parse(attempt.deadlineAt) + 1000,
    );
    expect((await answer(session, attempt.attemptId, 2, 'A', 1)).status).toBe(
      410,
    );
    const payload: unknown = await (
      await call(`/exam-attempts/${attempt.attemptId}/result`, session)
    ).json();
    expect(mathResultSchema.parse(payload)).toMatchObject({
      status: 'expired',
      answeredCount: 1,
      correctCount: 1,
      durationSec: 1800,
    });
  });
  it('allows a coalesced offline correction but never resets its budget', async () => {
    const session = crypto.randomUUID();
    const attempt = await create(session);
    const payload: unknown = await (
      await answer(session, attempt.attemptId, 1, 'B', 2)
    ).json();
    expect(mathAnswerSchema.parse(payload)).toMatchObject({
      changeCount: 1,
      remainingCorrections: 0,
    });
    expect((await answer(session, attempt.attemptId, 1, 'A', 1)).status).toBe(
      409,
    );
  });
  it('requires the session, not just an attempt URL', async () => {
    const attempt = await create(crypto.randomUUID());
    for (const suffix of ['', '/questions', '/result'])
      expect(
        (
          await call(
            `/exam-attempts/${attempt.attemptId}${suffix}`,
            crypto.randomUUID(),
          )
        ).status,
      ).toBe(404);
    expect(
      (
        await fetch(
          `${location.origin}/api/v1/exams/ort-math-part1/active-attempt`,
        )
      ).status,
    ).toBe(401);
  });
  it('scores all skipped, all correct and all wrong with consistent topic totals', async () => {
    const attempt = await create(crypto.randomUUID());
    expect(scoreMath(attempt, Date.now())).toMatchObject({
      correctCount: 0,
      wrongCount: 0,
      skippedCount: 30,
      accuracyPct: 0,
    });
    for (const correct of [true, false]) {
      attempt.answers = Object.fromEntries(
        mathDataset.questions.map((q) => [
          q.id,
          {
            questionId: q.id,
            selectedOption: correct
              ? q.correctOption
              : q.correctOption === 'A'
                ? ('B' as const)
                : ('A' as const),
            ackSequence: 1,
            changeCount: 0,
            remainingCorrections: 1,
            updatedAt: attempt.startedAt,
          },
        ]),
      );
      const result = scoreMath(attempt, Date.now());
      expect(result).toMatchObject({
        correctCount: correct ? 30 : 0,
        wrongCount: correct ? 0 : 30,
        skippedCount: 0,
        accuracyPct: correct ? 100 : 0,
      });
      expect(result.topics.reduce((sum, topic) => sum + topic.total, 0)).toBe(
        30,
      );
    }
  });
});
