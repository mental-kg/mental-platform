import { queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
import {
  activeAttemptSchema,
  type Answer,
  type TimedAttempt,
} from '../model/schema';
import {
  mathAttemptSchema,
  mathAnswerSchema,
  mathResultSchema,
  type MathAttempt,
} from '../model/math-schema';
const path = (id: string) => `/v1/exam-attempts/${encodeURIComponent(id)}`;
function normalize(attempt: MathAttempt): TimedAttempt {
  return {
    id: attempt.attemptId,
    status: attempt.status === 'in_progress' ? 'active' : 'completed',
    startedAt: attempt.startedAt,
    expiresAt: attempt.deadlineAt,
    serverNow: attempt.serverNow,
    receivedAt: performance.now(),
    maxCorrectionsPerQuestion: attempt.maxCorrectionsPerQuestion,
    questionSetVersion: attempt.questionSetVersion,
    answers: Object.fromEntries(
      Object.entries(attempt.answers).map(([id, answer]) => [
        id,
        { optionId: answer.selectedOption, sequence: answer.ackSequence },
      ]),
    ),
  };
}
export const mathAttemptApi = {
  async create(key: string) {
    return normalize(
      await request('/v1/exam-attempts', mathAttemptSchema, {
        method: 'POST',
        body: { examId: 'ort-math-part1', locale: 'ru' },
        idempotencyKey: key,
      }),
    );
  },
  async get(id: string, signal?: AbortSignal) {
    return normalize(await request(path(id), mathAttemptSchema, { signal }));
  },
  async save(id: string, questionId: string, answer: Answer): Promise<Answer> {
    const key = `${id}:${questionId}:${String(answer.sequence)}`;
    const response = await request(
      `${path(id)}/answers/${encodeURIComponent(questionId)}`,
      mathAnswerSchema,
      {
        method: 'PUT',
        body: {
          questionId,
          selectedOption: answer.optionId,
          clientSequence: answer.sequence,
          idempotencyKey: key,
        },
        idempotencyKey: key,
      },
    );
    return {
      optionId: response.selectedOption,
      sequence: response.ackSequence,
    };
  },
  async finish(
    id: string,
    key: string,
    expectedSequences: Record<string, number>,
  ) {
    const result = await request(`${path(id)}/submit`, mathResultSchema, {
      method: 'POST',
      body: { expectedSequences },
      idempotencyKey: key,
    });
    return {
      attemptId: result.attemptId,
      correct: result.correctCount,
      answered: result.answeredCount,
      total: 30,
      completedAt: result.completedAt,
      demo: result.demo,
    };
  },
};
export const mathAttemptOptions = (id: string) =>
  queryOptions({
    queryKey: ['math-attempt', id],
    queryFn: ({ signal }) => mathAttemptApi.get(id, signal),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 15000,
  });
export const mathActiveAttemptOptions = () =>
  queryOptions({
    queryKey: ['math-active-attempt'],
    queryFn: ({ signal }) =>
      request('/v1/exams/ort-math-part1/active-attempt', activeAttemptSchema, {
        signal,
      }),
    staleTime: 0,
  });
export const mathResultOptions = (id: string) =>
  queryOptions({
    queryKey: ['math-result', id],
    queryFn: ({ signal }) =>
      request(`${path(id)}/result`, mathResultSchema, { signal }),
    staleTime: Infinity,
  });
