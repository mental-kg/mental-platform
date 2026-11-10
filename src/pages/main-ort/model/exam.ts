import { z } from 'zod';

const optionId = z.enum(['А', 'Б', 'В', 'Г', 'Д']);
const sectionId = z.enum([
  'math_compare',
  'math_choice',
  'verbal',
  'reading',
  'grammar',
]);
const text = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()).min(1),
});
const passage = z.discriminatedUnion('kind', [
  text.extend({ id: z.string(), kind: z.literal('standalone') }),
  z.object({
    id: z.string(),
    title: z.string(),
    kind: z.literal('paired_views'),
    textA: text,
    textB: text,
  }),
]);
const question = z.object({
  id: z.string(),
  sectionId,
  sectionPosition: z.number().int().min(1).max(30),
  type: z.enum([
    'quantitative_comparison',
    'single_choice',
    'analogy',
    'sentence_completion',
    'reading_comprehension',
    'grammar_single_choice',
  ]),
  stem: z.string(),
  options: z.array(z.object({ id: optionId, text: z.string() })),
  correctOptionId: optionId,
  topic: z.string(),
  explanation: z.string(),
  columnA: z.string().optional(),
  columnB: z.string().optional(),
  condition: z.string().nullable().optional(),
  passageId: z.string().optional(),
  contentSource: z.literal('original_synthetic'),
  reviewStatus: z.literal('unreviewed'),
});
export const examSchema = z
  .object({
    id: z.string(),
    version: z.string(),
    locale: z.literal('ru-KG'),
    examType: z.literal('main_ort'),
    officialMaterial: z.literal(false),
    notOfficialDisclaimer: z.string(),
    scoring: z.object({
      method: z.literal('raw_correct_count'),
      scaledOfficialScoreAvailable: z.literal(false),
    }),
    sections: z
      .array(
        z.object({
          id: sectionId,
          title: z.string(),
          durationSec: z.number().positive(),
          count: z.literal(30),
          allowedOptionIds: z.array(optionId),
          displayGroup: z.string(),
        }),
      )
      .length(5),
    questions: z.array(question).length(150),
    passages: z.array(passage).length(3),
  })
  .superRefine((exam, ctx) => {
    const fail = (message: string) => {
      ctx.addIssue({ code: 'custom', message });
    };
    if (new Set(exam.questions.map((q) => q.id)).size !== 150)
      fail('Duplicate question IDs');
    if (new Set(exam.passages.map((p) => p.id)).size !== 3)
      fail('Duplicate passage IDs');
    const ids = ['math_compare', 'math_choice', 'verbal', 'reading', 'grammar'];
    const durations = [1800, 3600, 1800, 3600, 2100];
    exam.sections.forEach((s, i) => {
      if (s.id !== ids[i] || s.durationSec !== durations[i])
        fail('Invalid section schedule');
      const qs = exam.questions
        .filter((q) => q.sectionId === s.id)
        .sort((a, b) => a.sectionPosition - b.sectionPosition);
      if (qs.length !== 30 || qs.some((q, n) => q.sectionPosition !== n + 1))
        fail('Invalid section positions');
      const expected =
        i === 1 ? ['А', 'Б', 'В', 'Г', 'Д'] : ['А', 'Б', 'В', 'Г'];
      if (s.allowedOptionIds.join() !== expected.join())
        fail('Invalid options');
      qs.forEach((q) => {
        if (
          q.options.map((o) => o.id).join() !== expected.join() ||
          !q.options.some((o) => o.id === q.correctOptionId)
        )
          fail('Invalid question options');
        if (
          i === 0 &&
          (q.type !== 'quantitative_comparison' || !q.columnA || !q.columnB)
        )
          fail('Invalid comparison');
        if (
          i === 3 &&
          (!q.passageId || !exam.passages.some((p) => p.id === q.passageId))
        )
          fail('Missing passage');
      });
    });
  });
export type ExamDefinition = z.infer<typeof examSchema>;
export type Question = z.infer<typeof question>;
export type ReadingPassage = z.infer<typeof passage>;
export const examProfileSchema = z.object({
  fullName: z.string().trim().min(3),
  phone: z.string().regex(/^\+?\d[\d\s()-]{7,17}$/),
  school: z.string().trim().min(1),
  region: z.enum([
    'chuy',
    'osh',
    'jalal-abad',
    'naryn',
    'talas',
    'issyk-kul',
    'batken',
    'bishkek',
  ]),
});
export const attemptSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.uuid(),
  examId: z.string(),
  examVersion: z.string(),
  locale: z.literal('ru-KG'),
  status: z.enum(['in_progress', 'completed']),
  startedAtEpochMs: z.number().nonnegative(),
  updatedAtEpochMs: z.number(),
  completedAtEpochMs: z.number().optional(),
  answers: z.record(z.string(), optionId),
  flaggedQuestionIds: z.array(z.string()),
  lastViewedQuestionId: z.string().optional(),
  sectionCompletedAt: z.record(z.string(), z.number()),
  profile: examProfileSchema.optional(),
});
export type Attempt = z.infer<typeof attemptSchema>;
export type ExamProfile = NonNullable<Attempt['profile']>;
export function getExamTime(
  exam: ExamDefinition,
  started: number,
  now: number,
  sectionCompletedAt: Attempt['sectionCompletedAt'] = {},
) {
  let sectionStart = started;
  for (const [sectionIndex, section] of exam.sections.entries()) {
    const deadline = sectionStart + section.durationSec * 1000;
    const early = sectionCompletedAt[section.id];
    if (early !== undefined && early >= sectionStart && early <= deadline) {
      sectionStart = early;
      continue;
    }
    if (now < deadline)
      return {
        finished: false,
        sectionIndex,
        remainingMs: deadline - Math.max(now, sectionStart),
      };
    sectionStart = deadline;
  }
  return { finished: true, sectionIndex: -1, remainingMs: 0 };
}
export function reconcile(
  exam: ExamDefinition,
  attempt: Attempt,
  now: number,
): Attempt {
  if (attempt.status === 'completed') return attempt;
  const sectionCompletedAt = { ...attempt.sectionCompletedAt };
  let sectionStart = attempt.startedAtEpochMs;
  for (const s of exam.sections) {
    const deadline = sectionStart + s.durationSec * 1000;
    const early = sectionCompletedAt[s.id];
    if (early !== undefined && early >= sectionStart && early <= deadline) {
      sectionStart = early;
      continue;
    }
    if (now >= deadline) {
      sectionCompletedAt[s.id] = deadline;
      sectionStart = deadline;
    } else break;
  }
  if (
    exam.sections.every(
      (section) => sectionCompletedAt[section.id] !== undefined,
    )
  )
    return {
      ...attempt,
      sectionCompletedAt,
      status: 'completed',
      completedAtEpochMs: sectionStart,
      updatedAtEpochMs: now,
    };
  return Object.keys(sectionCompletedAt).length ===
    Object.keys(attempt.sectionCompletedAt).length
    ? attempt
    : { ...attempt, sectionCompletedAt, updatedAtEpochMs: now };
}
export function newAttempt(
  exam: ExamDefinition,
  now: number,
  profile?: ExamProfile,
): Attempt {
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    examId: exam.id,
    examVersion: exam.version,
    locale: exam.locale,
    status: 'in_progress',
    startedAtEpochMs: now,
    updatedAtEpochMs: now,
    answers: {},
    flaggedQuestionIds: [],
    sectionCompletedAt: {},
    ...(profile ? { profile } : {}),
  };
}
export type Action =
  | {
      type: 'answer';
      questionId: string;
      optionId: Question['correctOptionId'];
    }
  | { type: 'clear' | 'flag' | 'view'; questionId: string }
  | { type: 'complete-section' }
  | { type: 'finish' };
export function updateAttempt(
  exam: ExamDefinition,
  input: Attempt,
  action: Action,
  now: number,
): Attempt {
  const a = reconcile(exam, input, now);
  if (a.status === 'completed') return a;
  if (action.type === 'finish')
    return {
      ...a,
      status: 'completed',
      completedAtEpochMs: now,
      updatedAtEpochMs: now,
    };
  const time = getExamTime(exam, a.startedAtEpochMs, now, a.sectionCompletedAt);
  const activeSection = exam.sections[time.sectionIndex];
  if (action.type === 'complete-section') {
    if (!activeSection) return a;
    const sectionQuestions = exam.questions.filter(
      (q) => q.sectionId === activeSection.id,
    );
    if (!sectionQuestions.every((q) => a.answers[q.id] !== undefined)) return a;
    const completed = {
      ...a,
      sectionCompletedAt: { ...a.sectionCompletedAt, [activeSection.id]: now },
      updatedAtEpochMs: now,
    };
    return reconcile(exam, completed, now);
  }
  const q = exam.questions.find((q) => q.id === action.questionId);
  if (!q || q.sectionId !== activeSection?.id) return a;
  const next = { ...a, answers: { ...a.answers }, updatedAtEpochMs: now };
  if (
    action.type === 'answer' &&
    q.options.some((o) => o.id === action.optionId)
  )
    next.answers[q.id] = action.optionId;
  if (action.type === 'clear')
    next.answers = Object.fromEntries(
      Object.entries(next.answers).filter(([id]) => id !== q.id),
    );
  if (action.type === 'flag')
    next.flaggedQuestionIds = a.flaggedQuestionIds.includes(q.id)
      ? a.flaggedQuestionIds.filter((id) => id !== q.id)
      : [...a.flaggedQuestionIds, q.id];
  if (action.type === 'view') next.lastViewedQuestionId = q.id;
  return next;
}
export function scoreQuestions(
  questions: Question[],
  answers: Attempt['answers'],
) {
  const correct = questions.filter(
    (q) => answers[q.id] === q.correctOptionId,
  ).length;
  const answered = questions.filter((q) =>
    q.options.some((o) => o.id === answers[q.id]),
  ).length;
  return {
    total: questions.length,
    correct,
    incorrect: answered - correct,
    unanswered: questions.length - answered,
    percent: questions.length
      ? Math.round((correct / questions.length) * 100)
      : 0,
  };
}
export function scoreExam(exam: ExamDefinition, attempt: Attempt) {
  const raw = scoreQuestions(exam.questions, attempt.answers);
  return {
    ...raw,
    sections: exam.sections.map((s) => ({
      ...s,
      ...scoreQuestions(
        exam.questions.filter((q) => q.sectionId === s.id),
        attempt.answers,
      ),
    })),
    topics: [...new Set(exam.questions.map((q) => q.topic))]
      .map((topic) => ({
        topic,
        ...scoreQuestions(
          exam.questions.filter((q) => q.topic === topic),
          attempt.answers,
        ),
      }))
      .sort((a, b) => b.incorrect - a.incorrect),
  };
}
