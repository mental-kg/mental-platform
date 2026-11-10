import { describe, expect, it, vi } from 'vitest';
import data from '../data/exam.json';
import { demoCases, getDemoReportData } from '../data/report-demo';
import { examSchema, newAttempt, type Attempt } from './exam';
import {
  buildOrtReport,
  estimateOrtPoints,
  freeReviewQuestionIds,
} from './report';
import {
  planKey,
  previewKey,
  readPlanDays,
  readPreview,
  savePlanDays,
  savePreview,
} from './report-storage';

const exam = examSchema.parse(data);

function completed(id: string, answers: Attempt['answers'] = {}): Attempt {
  return {
    ...newAttempt(exam, 1000),
    id,
    status: 'completed',
    completedAtEpochMs: 61000,
    updatedAtEpochMs: 61000,
    answers,
  };
}

describe('local ORT report', () => {
  it('derives training points from the answer count', () => {
    expect(estimateOrtPoints(0, 150)).toBe(0);
    expect(estimateOrtPoints(75, 150)).toBe(123);
    expect(estimateOrtPoints(150, 150)).toBe(245);
    expect(estimateOrtPoints(160, 150)).toBe(245);
    expect(estimateOrtPoints(10, 0)).toBe(0);
  });
  it('keeps all metrics consistent with real answers, including blanks in the denominator', () => {
    const first = exam.questions[0];
    const second = exam.questions[1];
    if (!first || !second) throw new Error('Question fixture is incomplete');
    const wrong = second.options.find(
      (option) => option.id !== second.correctOptionId,
    );
    if (!wrong) throw new Error('Wrong option fixture is incomplete');
    const attempt = completed('00000000-0000-4000-8000-000000000001', {
      [first.id]: first.correctOptionId,
      [second.id]: wrong.id,
    });
    const report = buildOrtReport(exam, attempt, 'real');
    expect(report.summary).toEqual({
      total: 150,
      correct: 1,
      incorrect: 1,
      skipped: 148,
      percent: 1,
      durationSec: 60,
    });
    expect(
      report.summary.correct +
        report.summary.incorrect +
        report.summary.skipped,
    ).toBe(report.summary.total);
    expect(
      report.sections.reduce((sum, section) => sum + section.correct, 0),
    ).toBe(report.summary.correct);
    expect(report.skills.reduce((sum, skill) => sum + skill.total, 0)).toBe(
      150,
    );
    expect(
      report.questions.find((item) => item.question.id === first.id)?.outcome,
    ).toBe('correct');
    expect(
      report.questions.find((item) => item.question.id === second.id)?.outcome,
    ).toBe('incorrect');
    expect(report.questions[2]?.outcome).toBe('skipped');
  });

  it('does not invent individual timing and only compares eligible attempts', () => {
    const current = completed('00000000-0000-4000-8000-000000000002');
    const eligible = completed('00000000-0000-4000-8000-000000000003');
    const hinted = completed('00000000-0000-4000-8000-000000000004');
    const wrongVersion = {
      ...eligible,
      id: '00000000-0000-4000-8000-000000000005',
      examVersion: 'old',
    };
    const report = buildOrtReport(exam, current, 'real', [
      { attempt: eligible, hasHints: false, repeatedContent: false },
      { attempt: hinted, hasHints: true, repeatedContent: false },
      { attempt: wrongVersion, hasHints: false, repeatedContent: false },
    ]);
    expect(report.summary.durationSec).toBe(60);
    expect(report.history.map((point) => point.attemptId)).toEqual([
      eligible.id,
      current.id,
    ]);
    expect(report.history.every((point) => point.total === 150)).toBe(true);
  });

  it('persists preview and plan independently of attempt data and handles corrupted records', () => {
    const id = '00000000-0000-4000-8000-000000000099';
    localStorage.removeItem(previewKey(id));
    localStorage.removeItem(planKey(id));
    expect(readPreview(id)).toBe(false);
    expect(savePreview(id)).toBe(true);
    expect(readPreview(id)).toBe(true);
    expect(savePlanDays(id, [1, 3])).toBe(true);
    expect(readPlanDays(id)).toEqual([1, 3]);
    localStorage.setItem(previewKey(id), 'bad json');
    localStorage.setItem(planKey(id), '{"version":4}');
    expect(readPreview(id)).toBe(false);
    expect(readPlanDays(id)).toEqual([]);
    const unavailable = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('Quota', 'QuotaExceededError');
      });
    expect(savePreview(id)).toBe(false);
    expect(savePlanDays(id, [1])).toBe(false);
    unavailable.mockRestore();
  });

  it('derives every demo state from its fixture without contradictory totals', () => {
    for (const variant of demoCases) {
      const { attempt, history } = getDemoReportData(exam, variant.id);
      const report = buildOrtReport(exam, attempt, 'demo', history);
      expect(
        report.summary.correct +
          report.summary.incorrect +
          report.summary.skipped,
      ).toBe(150);
      expect(
        report.sections.reduce((sum, section) => sum + section.total, 0),
      ).toBe(150);
      if (variant.id === 'blank') expect(report.summary.skipped).toBe(150);
      if (variant.id === 'perfect') expect(report.summary.correct).toBe(150);
      if (variant.id === 'no-time')
        expect(report.summary.durationSec).toBeNull();
      if (variant.id === 'first') expect(report.history).toHaveLength(1);
      if (variant.id === 'ordinary') expect(report.history).toHaveLength(3);
    }
  });
});

it('curates three math, two analogy, two reading and one grammar free reviews', () => {
  const questions = exam.questions.filter((question) =>
    freeReviewQuestionIds.has(question.id),
  );
  expect(questions).toHaveLength(8);
  expect(
    questions.filter((question) => question.sectionId.startsWith('math_')),
  ).toHaveLength(3);
  expect(
    questions.filter((question) => question.type === 'analogy'),
  ).toHaveLength(2);
  expect(
    questions.filter((question) => question.sectionId === 'reading'),
  ).toHaveLength(2);
  expect(
    questions.filter((question) => question.sectionId === 'grammar'),
  ).toHaveLength(1);
});
