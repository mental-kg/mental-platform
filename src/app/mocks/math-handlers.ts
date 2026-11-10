import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  mathAttemptSchema,
  mathResultSchema,
  type MathAttempt,
} from '@/entities/exam-attempt';
import { comparisonOptionSchema } from '@/entities/question';
import { readRecord, writeRecord } from '@/shared/lib/storage';
import { env } from '@/shared/config';
import {
  mathDataset,
  mathExam,
  mathQuestions,
  scoreMath,
} from './math-fixtures';

const stateSchema = z.object({
  attempts: z.record(z.string(), mathAttemptSchema),
  results: z.record(z.string(), mathResultSchema),
  keys: z.record(z.string(), z.string()),
});
type State = z.infer<typeof stateSchema>;
let queue: Promise<unknown> = Promise.resolve();
const error = (status: number) =>
  HttpResponse.json({ code: `HTTP_${String(status)}` }, { status });
const base = `${env.apiUrl}/v1`;
function finalize(state: State, attempt: MathAttempt, now = Date.now()) {
  const result = state.results[attempt.attemptId] ?? scoreMath(attempt, now);
  state.results[attempt.attemptId] = result;
  attempt.status = result.status;
  return result;
}
function transaction(
  session: string | undefined,
  work: (state: State) => Response | Promise<Response>,
) {
  const run = async () => {
    await delay(80);
    if (!session) return error(401);
    const stored = await readRecord(
      'mental-math-demo-server',
      'sessions',
      session,
    );
    const state: State =
      stored === undefined
        ? { attempts: {}, results: {}, keys: {} }
        : stateSchema.parse(stored);
    for (const attempt of Object.values(state.attempts))
      if (
        attempt.status === 'in_progress' &&
        Date.now() >= Date.parse(attempt.deadlineAt)
      )
        finalize(state, attempt);
    const response = await work(state);
    await writeRecord('mental-math-demo-server', 'sessions', session, state);
    return response;
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}
const answerInput = z.object({
  questionId: z.string(),
  selectedOption: comparisonOptionSchema,
  clientSequence: z.number().int().min(1).max(2),
  idempotencyKey: z.string().min(1),
});
const submitInput = z.object({
  expectedSequences: z.record(z.string(), z.number().int().min(1).max(2)),
});
export const mathHandlers = [
  http.get(`${base}/exams/ort-math-part1`, () => HttpResponse.json(mathExam)),
  http.get(`${base}/exams/ort-math-part1/example`, () =>
    HttpResponse.json(mathQuestions[0]),
  ),
  http.get(`${base}/exams/ort-math-part1/example/explanation`, () =>
    HttpResponse.json({ explanation: mathDataset.questions[0]?.explanationRu }),
  ),
  http.get(`${base}/exams/ort-math-part1/active-attempt`, ({ cookies }) =>
    transaction(cookies.mental_demo_session, (state) =>
      HttpResponse.json({
        attemptId:
          Object.values(state.attempts).find((a) => a.status === 'in_progress')
            ?.attemptId ?? null,
      }),
    ),
  ),
  http.post(`${base}/exam-attempts`, ({ request, cookies }) =>
    transaction(cookies.mental_demo_session, async (state) => {
      const key = request.headers.get('Idempotency-Key');
      if (!key) return error(400);
      const input = z
        .object({
          examId: z.literal('ort-math-part1'),
          locale: z.literal('ru'),
        })
        .safeParse(await request.json());
      if (!input.success) return error(422);
      const prior = state.keys[key];
      if (prior) return HttpResponse.json(state.attempts[prior]);
      const active = Object.values(state.attempts).find(
        (a) => a.status === 'in_progress',
      );
      if (active) {
        state.keys[key] = active.attemptId;
        return HttpResponse.json({
          ...active,
          serverNow: new Date(Date.now()).toISOString(),
        });
      }
      const now = Date.now();
      const attempt = mathAttemptSchema.parse({
        attemptId: crypto.randomUUID(),
        examId: mathExam.id,
        status: 'in_progress',
        startedAt: new Date(now).toISOString(),
        deadlineAt: new Date(now + 1800000).toISOString(),
        serverNow: new Date(now).toISOString(),
        questionSetVersion: mathDataset.datasetId,
        maxCorrectionsPerQuestion: 1,
        answers: {},
      });
      state.attempts[attempt.attemptId] = attempt;
      state.keys[key] = attempt.attemptId;
      return HttpResponse.json(attempt, { status: 201 });
    }),
  ),
  http.get(`${base}/exam-attempts/:id`, ({ params, cookies }) =>
    transaction(cookies.mental_demo_session, (state) => {
      const attempt = state.attempts[String(params.id)];
      return attempt
        ? HttpResponse.json({
            ...attempt,
            serverNow: new Date(Date.now()).toISOString(),
          })
        : error(404);
    }),
  ),
  http.get(`${base}/exam-attempts/:id/questions`, ({ params, cookies }) =>
    transaction(cookies.mental_demo_session, (state) =>
      state.attempts[String(params.id)]
        ? HttpResponse.json(mathQuestions)
        : error(404),
    ),
  ),
  http.put(
    `${base}/exam-attempts/:id/answers/:questionId`,
    ({ request, params, cookies }) =>
      transaction(cookies.mental_demo_session, async (state) => {
        const attempt = state.attempts[String(params.id)];
        if (!attempt) return error(404);
        if (attempt.status !== 'in_progress') return error(410);
        const parsed = answerInput.safeParse(await request.json());
        if (!parsed.success) return error(422);
        const input = parsed.data;
        if (
          input.questionId !== params.questionId ||
          !mathQuestions.some((q) => q.id === input.questionId) ||
          request.headers.get('Idempotency-Key') !== input.idempotencyKey
        )
          return error(422);
        const previous = attempt.answers[input.questionId];
        if (
          previous &&
          (input.clientSequence < previous.ackSequence ||
            (input.clientSequence === previous.ackSequence &&
              input.selectedOption !== previous.selectedOption))
        )
          return error(409);
        if (previous?.ackSequence === input.clientSequence)
          return HttpResponse.json(previous);
        // Coalesced offline version 2 consumes the one correction even if version 1 never arrived.
        if (previous && previous.remainingCorrections === 0) return error(409);
        const answer = {
          questionId: input.questionId,
          selectedOption: input.selectedOption,
          changeCount: input.clientSequence - 1,
          remainingCorrections: 2 - input.clientSequence,
          ackSequence: input.clientSequence,
          updatedAt: new Date(Date.now()).toISOString(),
        };
        attempt.answers[input.questionId] = answer;
        return HttpResponse.json(answer);
      }),
  ),
  http.post(
    `${base}/exam-attempts/:id/submit`,
    ({ params, request, cookies }) =>
      transaction(cookies.mental_demo_session, async (state) => {
        const attempt = state.attempts[String(params.id)];
        if (!attempt) return error(404);
        if (!request.headers.get('Idempotency-Key')) return error(400);
        const prior = state.results[attempt.attemptId];
        if (prior) return HttpResponse.json(prior);
        const parsed = submitInput.safeParse(await request.json());
        if (!parsed.success) return error(422);
        if (
          Object.entries(parsed.data.expectedSequences).some(
            ([id, version]) => attempt.answers[id]?.ackSequence !== version,
          )
        )
          return error(409);
        return HttpResponse.json(finalize(state, attempt));
      }),
  ),
  http.get(`${base}/exam-attempts/:id/result`, ({ params, cookies }) =>
    transaction(cookies.mental_demo_session, (state) => {
      const id = String(params.id);
      if (!state.attempts[id]) return error(404);
      return state.results[id]
        ? HttpResponse.json(state.results[id])
        : error(409);
    }),
  ),
];
