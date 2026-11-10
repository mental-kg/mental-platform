import { queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
import {
  attemptSchema,
  answerSchema,
  resultSchema,
  activeAttemptSchema,
  type Answer,
} from '../model/schema';
const path = (id: string) => `/attempts/${encodeURIComponent(id)}`;
export const attemptApi = {
  async create(key: string) {
    return request('/exams/ort/attempts', attemptSchema, {
      method: 'POST',
      body: {},
      idempotencyKey: key,
    });
  },
  async get(id: string, signal?: AbortSignal) {
    const data = await request(path(id), attemptSchema, { signal });
    return { ...data, receivedAt: performance.now() };
  },
  save(id: string, questionId: string, answer: Answer) {
    return request(
      `${path(id)}/answers/${encodeURIComponent(questionId)}`,
      answerSchema,
      { method: 'PUT', body: answer },
    );
  },
  finish(id: string, key: string, expectedSequences: Record<string, number>) {
    return request(`${path(id)}/finish`, resultSchema, {
      method: 'POST',
      body: { expectedSequences },
      idempotencyKey: key,
    });
  },
};
export const attemptOptions = (id: string) =>
  queryOptions({
    queryKey: ['attempt', id],
    queryFn: ({ signal }) => attemptApi.get(id, signal),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30000,
  });
export const activeAttemptOptions = () =>
  queryOptions({
    queryKey: ['active-attempt'],
    queryFn: ({ signal }) =>
      request('/exams/ort/active-attempt', activeAttemptSchema, { signal }),
    staleTime: 0,
  });
export const resultOptions = (id: string) =>
  queryOptions({
    queryKey: ['result', id],
    queryFn: ({ signal }) =>
      request(`${path(id)}/result`, resultSchema, { signal }),
    staleTime: Infinity,
  });
