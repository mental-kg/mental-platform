import { describe, expect, it } from 'vitest';
import {
  learningReads,
  learnFixtureQuestion,
  testLearnSession,
} from '../../../../tests/fixtures/learning-path';
import {
  dailyPlanSchema,
  forecastSchema,
  learnMeSchema,
  librarySchema,
  mistakesSchema,
  pathSchema,
  subjectsSchema,
  unitDetailsSchema,
} from './catalog';
import {
  answerReceiptSchema,
  diagnosticSchema,
  sessionResultSchema,
  sessionSchema,
  theorySchema,
} from './session';

const reads = learningReads();
const question = learnFixtureQuestion('question', 'Какое число чётное?');
const session = testLearnSession({ kind: 'practice', questions: [question] });

describe('learning v2 server responses', () => {
  it.each([
    ['/learn/me', learnMeSchema],
    ['/learn/subjects', subjectsSchema],
    ['/learn/subjects/math/path', pathSchema],
    ['/learn/units/math-u01', unitDetailsSchema],
    ['/learn/library/math', librarySchema],
    ['/learn/plan/today', dailyPlanSchema],
    ['/learn/forecast', forecastSchema],
    ['/learn/mistakes', mistakesSchema],
    ['/learn/diagnostic/result', diagnosticSchema],
  ] as const)('validates %s', (path, schema) => {
    expect(schema.safeParse(reads[path]).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
  });

  it('validates receipts, snapshots, theory and finish for all start routes', () => {
    expect(sessionSchema.safeParse(session).success).toBe(true);
    expect(
      theorySchema.safeParse({
        unitSlug: 'math-u01',
        blocks: [],
        passages: [],
        examples: [{ question, correctAnswer: 'А', solution: 'Пример' }],
      }).success,
    ).toBe(true);
    expect(
      answerReceiptSchema.safeParse({
        itemId: question.id,
        sequence: 1,
        isCorrect: null,
        similar: null,
        feedback: null,
      }).success,
    ).toBe(true);
    expect(
      sessionResultSchema.safeParse({
        id: session.id,
        kind: 'practice',
        correct: 1,
        total: 1,
        passed: true,
        unitState: 'mini_test',
      }).success,
    ).toBe(true);
  });

  it('rejects malformed progress, dates and unsafe color values', () => {
    expect(
      sessionSchema.safeParse({ ...session, deadlineAt: 'tomorrow' }).success,
    ).toBe(false);
    expect(
      answerReceiptSchema.safeParse({ itemId: 'q', sequence: 0 }).success,
    ).toBe(false);
    const details = unitDetailsSchema.parse(reads['/learn/units/math-u01']);
    expect(
      unitDetailsSchema.safeParse({
        ...details,
        color: { ...details.color, main: 'url(https://invalid.test)' },
      }).success,
    ).toBe(false);
  });
});
