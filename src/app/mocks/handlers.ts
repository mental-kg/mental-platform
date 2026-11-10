import { mathHandlers } from './math-handlers';
import { learningHandlers } from './learning-handlers';
import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  attemptSchema,
  resultSchema,
  answerSchema,
} from '@/entities/exam-attempt';
import { readRecord, writeRecord } from '@/shared/lib/storage';
import { env } from '@/shared/config';
import { answerKey, demoExam, demoQuestions } from './fixtures';
const mockStateSchema = z.object({
  attempts: z.record(z.string(), attemptSchema),
  results: z.record(z.string(), resultSchema),
  createKeys: z.record(z.string(), z.string()),
});
type MockState = z.infer<typeof mockStateSchema>;
const empty = (): MockState => ({ attempts: {}, results: {}, createKeys: {} });
const error = (status: number) =>
  HttpResponse.json({ code: `HTTP_${String(status)}` }, { status });
// Simulate atomic server operations; this is not a security boundary.
let queue: Promise<unknown> = Promise.resolve();
function transaction(
  session: string | undefined,
  action: (state: MockState) => Response | Promise<Response>,
) {
  const run = async () => {
    await delay(100);
    if (!session) return error(401);
    const persisted = await readRecord(
      'mental-demo-server',
      'sessions',
      session,
    );
    const state =
      persisted === undefined ? empty() : mockStateSchema.parse(persisted);
    const result = await action(state);
    await writeRecord('mental-demo-server', 'sessions', session, state);
    return result;
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}
const finishSchema = z.object({
  expectedSequences: z.record(z.string(), z.number().int().positive()),
});
export const handlers = [
  ...learningHandlers,
  ...mathHandlers,
  http.get(`${env.apiUrl}/exams/ort`, () => HttpResponse.json(demoExam)),
  http.get(`${env.apiUrl}/exams/ort/active-attempt`, ({ cookies }) =>
    transaction(cookies.mental_demo_session, (state) =>
      HttpResponse.json({
        attemptId:
          Object.values(state.attempts).find(
            (attempt) => attempt.status === 'active',
          )?.id ?? null,
      }),
    ),
  ),
  http.post(`${env.apiUrl}/exams/ort/attempts`, ({ request, cookies }) =>
    transaction(cookies.mental_demo_session, (state) => {
      const key = request.headers.get('Idempotency-Key');
      if (!key) return error(400);
      const prior = state.createKeys[key];
      if (prior) return HttpResponse.json(state.attempts[prior]);
      const active = Object.values(state.attempts).find(
        (attempt) => attempt.status === 'active',
      );
      if (active) {
        state.createKeys[key] = active.id;
        return HttpResponse.json(active);
      }
      const now = Date.now();
      const attempt = {
        id: crypto.randomUUID(),
        status: 'active' as const,
        startedAt: new Date(now).toISOString(),
        expiresAt: new Date(
          now + demoExam.durationSeconds * 1000,
        ).toISOString(),
        serverNow: new Date(now).toISOString(),
        answers: {},
      };
      state.attempts[attempt.id] = attempt;
      state.createKeys[key] = attempt.id;
      return HttpResponse.json(attempt, { status: 201 });
    }),
  ),
  http.get(`${env.apiUrl}/attempts/:id`, ({ params, cookies }) =>
    transaction(cookies.mental_demo_session, (state) => {
      const attempt = state.attempts[String(params.id)];
      return attempt
        ? HttpResponse.json({ ...attempt, serverNow: new Date().toISOString() })
        : error(404);
    }),
  ),
  http.get(`${env.apiUrl}/attempts/:id/questions`, ({ params, cookies }) =>
    transaction(cookies.mental_demo_session, (state) =>
      state.attempts[String(params.id)]
        ? HttpResponse.json(demoQuestions)
        : error(404),
    ),
  ),
  http.put(
    `${env.apiUrl}/attempts/:id/answers/:questionId`,
    ({ request, params, cookies }) =>
      transaction(cookies.mental_demo_session, async (state) => {
        const attempt = state.attempts[String(params.id)];
        if (!attempt) return error(404);
        if (
          attempt.status !== 'active' ||
          Date.now() >= Date.parse(attempt.expiresAt)
        )
          return error(410);
        const parsed = answerSchema.safeParse(await request.json());
        if (!parsed.success) return error(422);
        const questionId = String(params.questionId);
        const question = demoQuestions.find((item) => item.id === questionId);
        if (
          !question?.options.some(
            (option) => option.id === parsed.data.optionId,
          )
        )
          return error(422);
        const previous = attempt.answers[questionId];
        if (
          previous &&
          (previous.sequence > parsed.data.sequence ||
            (previous.sequence === parsed.data.sequence &&
              previous.optionId !== parsed.data.optionId))
        )
          return error(409);
        attempt.answers[questionId] = parsed.data;
        return HttpResponse.json(parsed.data);
      }),
  ),
  http.post(
    `${env.apiUrl}/attempts/:id/finish`,
    ({ request, params, cookies }) =>
      transaction(cookies.mental_demo_session, async (state) => {
        const id = String(params.id);
        const attempt = state.attempts[id];
        if (!attempt) return error(404);
        if (!request.headers.get('Idempotency-Key')) return error(400);
        const prior = state.results[id];
        if (prior) return HttpResponse.json(prior);
        const parsed = finishSchema.safeParse(await request.json());
        if (!parsed.success) return error(422);
        if (
          Date.now() < Date.parse(attempt.expiresAt) &&
          Object.entries(parsed.data.expectedSequences).some(
            ([key, sequence]) => attempt.answers[key]?.sequence !== sequence,
          )
        )
          return error(409);
        attempt.status = 'completed';
        const result = {
          attemptId: id,
          correct: Object.entries(attempt.answers).filter(
            ([key, answer]) => answer.optionId === answerKey[key],
          ).length,
          total: demoQuestions.length,
          answered: Object.keys(attempt.answers).length,
          completedAt: new Date().toISOString(),
          demo: true,
        };
        state.results[id] = result;
        return HttpResponse.json(result);
      }),
  ),
  http.get(`${env.apiUrl}/attempts/:id/result`, ({ params, cookies }) =>
    transaction(cookies.mental_demo_session, (state) => {
      const id = String(params.id);
      if (!state.attempts[id]) return error(404);
      return state.results[id]
        ? HttpResponse.json(state.results[id])
        : error(409);
    }),
  ),
];
