import { describe, it, expect } from 'vitest';
import data from '../data/exam.json';
import {
  examSchema,
  getExamTime,
  newAttempt,
  updateAttempt,
  scoreExam,
  reconcile,
} from './exam';
const exam = examSchema.parse(data);
describe('main ORT domain', () => {
  it.each([
    [0, 0],
    [1799, 0],
    [1800, 1],
    [5399, 1],
    [5400, 2],
    [7199, 2],
    [7200, 3],
    [10799, 3],
    [10800, 4],
    [12899, 4],
    [12900, -1],
  ])('resolves second %i to section %i', (seconds, index) => {
    expect(getExamTime(exam, 1000, 1000 + seconds * 1000).sectionIndex).toBe(
      index,
    );
  });
  it('scores empty, complete and mixed attempts by raw answer count', () => {
    const a = newAttempt(exam, 0);
    expect(scoreExam(exam, a)).toMatchObject({
      correct: 0,
      incorrect: 0,
      unanswered: 150,
      percent: 0,
    });
    a.answers = Object.fromEntries(
      exam.questions.map((q) => [q.id, q.correctOptionId]),
    );
    expect(scoreExam(exam, a)).toMatchObject({
      correct: 150,
      incorrect: 0,
      unanswered: 0,
      percent: 100,
    });
    a.answers['math_compare-01'] = 'Б';
    delete a.answers['math_compare-02'];
    expect(scoreExam(exam, a)).toMatchObject({
      correct: 148,
      incorrect: 1,
      unanswered: 1,
    });
  });
  it('blocks stale input exactly at deadline, permits unlimited corrections and clear', () => {
    let a = newAttempt(exam, 0);
    for (const optionId of ['А', 'Б', 'В', 'Г', 'А'] as const)
      a = updateAttempt(
        exam,
        a,
        { type: 'answer', questionId: 'math_compare-01', optionId },
        100,
      );
    expect(a.answers['math_compare-01']).toBe('А');
    a = updateAttempt(
      exam,
      a,
      { type: 'clear', questionId: 'math_compare-01' },
      200,
    );
    expect(a.answers).toEqual({});
    a = updateAttempt(
      exam,
      a,
      { type: 'answer', questionId: 'math_compare-01', optionId: 'А' },
      1800000,
    );
    expect(a.answers).toEqual({});
    expect(a.sectionCompletedAt.math_compare).toBe(1800000);
    const done = reconcile(exam, a, 12900000);
    expect(done.status).toBe('completed');
    expect(updateAttempt(exam, done, { type: 'finish' }, 12901000)).toBe(done);
  });
  it('advances early only after all 30 answers and restores the new section clock', () => {
    let a = newAttempt(exam, 1000);
    a = updateAttempt(exam, a, { type: 'complete-section' }, 2000);
    expect(
      getExamTime(exam, 1000, 2000, a.sectionCompletedAt).sectionIndex,
    ).toBe(0);
    for (const q of exam.questions.filter(
      (q) => q.sectionId === 'math_compare',
    ))
      a = updateAttempt(
        exam,
        a,
        { type: 'answer', questionId: q.id, optionId: q.correctOptionId },
        2000,
      );
    a = updateAttempt(exam, a, { type: 'complete-section' }, 3000);
    expect(a.sectionCompletedAt.math_compare).toBe(3000);
    expect(getExamTime(exam, 1000, 3000, a.sectionCompletedAt)).toMatchObject({
      sectionIndex: 1,
      remainingMs: 3600000,
    });
    expect(updateAttempt(exam, a, { type: 'complete-section' }, 4000)).toBe(a);
    const restored = structuredClone(a);
    expect(
      getExamTime(
        exam,
        restored.startedAtEpochMs,
        4000,
        restored.sectionCompletedAt,
      ).sectionIndex,
    ).toBe(1);
    const expired = reconcile(exam, restored, 3603000);
    expect(expired.sectionCompletedAt.math_choice).toBe(3603000);
    expect(
      getExamTime(exam, 1000, 3603000, expired.sectionCompletedAt).sectionIndex,
    ).toBe(2);
  });
  it('rejects duplicate IDs, missing passages and incorrect schedules', () => {
    const broken = structuredClone(data);
    const first = broken.questions[0];
    const second = broken.questions[1];
    if (!first || !second) throw new Error('Missing seed');
    second.id = first.id;
    expect(examSchema.safeParse(broken).success).toBe(false);
    expect(examSchema.safeParse({ ...data, passages: [] }).success).toBe(false);
    expect(
      examSchema.safeParse({ ...data, sections: [...data.sections].reverse() })
        .success,
    ).toBe(false);
  });
});
