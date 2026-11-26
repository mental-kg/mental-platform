import { expect, it } from 'vitest';
import {
  learnFixtureQuestion,
  testLearnSession,
} from '../../../../tests/fixtures/learning-path';
import type { LearnReceipt } from '@/entities/learning-path';
import {
  applyReceipt,
  nextAnswer,
  receiptMatches,
  remainingMs,
  timerLabel,
} from './session-flow';

const first = learnFixtureQuestion('first', 'Первое задание');
const second = learnFixtureQuestion('second', 'Следующее задание');
const session = {
  ...testLearnSession({ kind: 'practice', questions: [first, second] }),
  observedAt: 4_000,
  serverNow: '2026-11-27T08:00:00Z',
  deadlineAt: '2026-11-27T08:01:00Z',
};

it('anchors the countdown to the server snapshot and monotonic elapsed time', () => {
  expect(remainingMs(session, 14_000)).toBe(50_000);
  expect(remainingMs(session, 74_000)).toBe(0);
  expect(remainingMs({ ...session, deadlineAt: null }, 14_000)).toBeNull();
  expect(timerLabel(59_900)).toBe('01:00');
});

it('reuses the next sequence until it applies a matching receipt once', () => {
  const input = nextAnswer(session, first.id, 'Б', false);
  expect(nextAnswer(session, first.id, 'Б', false)).toEqual(input);
  const receipt: LearnReceipt = {
    itemId: first.id,
    sequence: 1,
    feedback: null,
    isCorrect: false,
    passages: [],
    similar: learnFixtureQuestion('similar', 'Похожее задание'),
    nextQuestions: [],
  };
  expect(receiptMatches(input, receipt)).toBe(true);
  expect(receiptMatches(input, { ...receipt, itemId: second.id })).toBe(false);
  const advanced = applyReceipt(session, receipt);
  expect(advanced.questions.map(({ id }) => id)).toEqual([
    'first',
    'similar',
    'second',
  ]);
  expect(applyReceipt(advanced, receipt)).toBe(advanced);
  expect(nextAnswer(advanced, 'similar', 'А', false).sequence).toBe(2);
});
