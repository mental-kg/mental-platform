import { request } from '@/shared/api';
import { env } from '@/shared/config';
import { unitDetailsSchema } from '../model/catalog';
import {
  answerInputSchema,
  answerReceiptSchema,
  sessionResultSchema,
  sessionSchema,
  type LearnAnswer,
} from '../model/session';

export type LearnStart =
  | {
      kind: 'unit' | 'review' | 'base_check' | 'practice' | 'section';
      slug: string;
    }
  | { kind: 'warmup' | 'mistakes' | 'diagnostic' };

const options = (signal: AbortSignal) => ({
  method: 'POST' as const,
  baseUrl: env.authApiUrl,
  signal,
});

async function createSession(action: LearnStart, signal: AbortSignal) {
  const post = options(signal);
  switch (action.kind) {
    case 'unit':
      return request(
        `/learn/units/${encodeURIComponent(action.slug)}/next`,
        sessionSchema,
        post,
      );
    case 'review':
      return request(
        `/learn/units/${encodeURIComponent(action.slug)}/review`,
        sessionSchema,
        post,
      );
    case 'base_check':
      return request(
        `/learn/units/${encodeURIComponent(action.slug)}/bases`,
        sessionSchema,
        post,
      );
    case 'practice':
      return request(
        `/learn/practice/units/${encodeURIComponent(action.slug)}`,
        sessionSchema,
        post,
      );
    case 'section':
      return request(
        `/learn/sections/${encodeURIComponent(action.slug)}/test`,
        sessionSchema,
        post,
      );
    case 'warmup':
      return request('/learn/practice/warmup', sessionSchema, post);
    case 'mistakes':
      return request('/learn/mistakes/practice', sessionSchema, post);
    case 'diagnostic':
      return request('/learn/diagnostic', sessionSchema, post);
  }
}

export async function startLearnSession(
  action: LearnStart,
  signal: AbortSignal,
) {
  return {
    ...(await createSession(action, signal)),
    observedAt: performance.now(),
  };
}

export function completeLearnTheory(slug: string, signal: AbortSignal) {
  return request(
    `/learn/units/${encodeURIComponent(slug)}/theory/complete`,
    unitDetailsSchema,
    options(signal),
  );
}

export function submitLearnAnswer(
  id: string,
  input: LearnAnswer,
  signal: AbortSignal,
) {
  return request(
    `/learn/sessions/${encodeURIComponent(id)}/answers`,
    answerReceiptSchema,
    {
      ...options(signal),
      body: answerInputSchema.parse(input),
    },
  );
}

export function finishLearnSession(id: string, signal: AbortSignal) {
  return request(
    `/learn/sessions/${encodeURIComponent(id)}/finish`,
    sessionResultSchema,
    options(signal),
  );
}
