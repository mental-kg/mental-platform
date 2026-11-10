import type { Attempt, ExamDefinition } from '../model/exam';
import type { HistoryCandidate } from '../model/report';

export const demoCases = [
  { id: 'ordinary', label: 'Обычная попытка' },
  { id: 'weak', label: 'Много ошибок' },
  { id: 'perfect', label: 'Всё верно' },
  { id: 'blank', label: 'Все пропущены' },
  { id: 'no-time', label: 'Нет времени' },
  { id: 'first', label: 'Первая попытка' },
] as const;

export type DemoCase = (typeof demoCases)[number]['id'];

function makeAttempt(
  exam: ExamDefinition,
  variant: DemoCase,
  ordinal: number,
  completedAt: number,
): Attempt {
  const answers: Attempt['answers'] = {};
  exam.questions.forEach((question, index) => {
    if (variant === 'blank' || (variant !== 'perfect' && index % 7 === 0))
      return;
    const correct =
      variant === 'perfect' ||
      (variant === 'weak' ? index % 4 : index % 5) <
        (variant === 'weak' ? 1 : 3);
    answers[question.id] = correct
      ? question.correctOptionId
      : (question.options.find(
          (option) => option.id !== question.correctOptionId,
        )?.id ?? question.correctOptionId);
  });
  const startedAt = completedAt - 7200000;
  return {
    schemaVersion: 1,
    id: `10000000-0000-4000-8000-${String(ordinal).padStart(12, '0')}`,
    examId: exam.id,
    examVersion: exam.version,
    locale: exam.locale,
    status: 'completed',
    startedAtEpochMs: startedAt,
    updatedAtEpochMs: completedAt,
    ...(variant === 'no-time' ? {} : { completedAtEpochMs: completedAt }),
    answers,
    flaggedQuestionIds: [],
    sectionCompletedAt: {},
  };
}

export function getDemoReportData(exam: ExamDefinition, variant: DemoCase) {
  const today = Date.UTC(2026, 9, 30, 12);
  const attempt = makeAttempt(exam, variant, 6, today);
  const history: HistoryCandidate[] =
    variant === 'ordinary'
      ? [
          {
            attempt: makeAttempt(exam, 'weak', 1, today - 21 * 86400000),
            hasHints: false,
            repeatedContent: false,
          },
          {
            attempt: makeAttempt(exam, 'ordinary', 2, today - 14 * 86400000),
            hasHints: false,
            repeatedContent: false,
          },
          {
            attempt: makeAttempt(exam, 'ordinary', 3, today - 7 * 86400000),
            hasHints: true,
            repeatedContent: false,
          },
        ]
      : [];
  return { attempt, history };
}
