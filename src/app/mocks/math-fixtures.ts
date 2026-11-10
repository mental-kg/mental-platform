import { z } from 'zod';
import {
  comparisonQuestionSchema,
  comparisonQuestionsSchema,
  comparisonOptionSchema,
} from '@/entities/question';
import { mathResultSchema, type MathAttempt } from '@/entities/exam-attempt';
import { mathExamSchema } from '@/entities/exam';
import source from './math-questions.json';

const privateQuestionSchema = comparisonQuestionSchema.extend({
  correctOption: comparisonOptionSchema,
  explanationRu: z.string().min(1),
});
export const mathDataset = z
  .object({
    datasetId: z.string(),
    durationSeconds: z.literal(1800),
    questionsCount: z.literal(30),
    settings: z.object({ maxCorrectionsPerQuestion: z.literal(1) }),
    questions: z.array(privateQuestionSchema).length(30),
  })
  .parse(source);
export const mathQuestions = comparisonQuestionsSchema.parse(
  mathDataset.questions,
);
export const mathExam = mathExamSchema.parse({
  id: 'ort-math-part1',
  title: 'ОРТ · Математика, часть I',
  locale: 'ru',
  durationSeconds: 1800,
  totalQuestions: 30,
  maxCorrectionsPerQuestion: 1,
  status: 'available',
  demo: true,
});

export function scoreMath(attempt: MathAttempt, now: number) {
  const questions = mathDataset.questions.map((question) => {
    const selectedOption = attempt.answers[question.id]?.selectedOption ?? null;
    return {
      questionId: question.id,
      topic: question.topic,
      selectedOption,
      correctOption: question.correctOption,
      explanationRu: question.explanationRu,
      outcome:
        selectedOption === null
          ? ('skipped' as const)
          : selectedOption === question.correctOption
            ? ('correct' as const)
            : ('wrong' as const),
    };
  });
  const correctCount = questions.filter((q) => q.outcome === 'correct').length;
  const wrongCount = questions.filter((q) => q.outcome === 'wrong').length;
  const topics = [...new Set(questions.map((q) => q.topic))].map((topic) => {
    const items = questions.filter((q) => q.topic === topic);
    return {
      topic,
      total: items.length,
      correct: items.filter((q) => q.outcome === 'correct').length,
      wrong: items.filter((q) => q.outcome === 'wrong').length,
      skipped: items.filter((q) => q.outcome === 'skipped').length,
    };
  });
  const endedAt = Math.min(now, Date.parse(attempt.deadlineAt));
  return mathResultSchema.parse({
    attemptId: attempt.attemptId,
    status: now >= Date.parse(attempt.deadlineAt) ? 'expired' : 'completed',
    correctCount,
    wrongCount,
    skippedCount: 30 - correctCount - wrongCount,
    answeredCount: correctCount + wrongCount,
    accuracyPct: Math.round((correctCount / 30) * 1000) / 10,
    durationSec: Math.max(
      0,
      Math.floor((endedAt - Date.parse(attempt.startedAt)) / 1000),
    ),
    completedAt: new Date(endedAt).toISOString(),
    demo: true,
    questions,
    topics,
  });
}
