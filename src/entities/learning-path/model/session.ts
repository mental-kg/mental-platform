import { z } from 'zod';
import { bankFigureSchema } from './bank-figure';
import {
  assessmentSchema,
  estimateSchema,
  instantSchema,
  sectionStateSchema,
  subjectSchema,
  theoryBlockSchema,
  unitStateSchema,
} from './catalog';

const count = z.number().int().nonnegative();
const kind = z.enum([
  'base_check',
  'entry',
  'practice',
  'mini_test',
  'fixing',
  'prerequisites',
  'section_test',
  'review',
  'rework_practice',
  'rework_test',
  'free_practice',
  'mistakes',
  'warmup',
  'diagnostic',
]);
const question = z.object({
  id: z.string(),
  section: z.string(),
  topic: z.string(),
  difficulty: z.number().int().min(1).max(5),
  stem: z.string(),
  columnA: z.string().nullish(),
  columnB: z.string().nullish(),
  passageId: z.string().nullish(),
  options: z.array(
    z.object({ id: z.enum(['А', 'Б', 'В', 'Г', 'Д']), text: z.string() }),
  ),
  figure: bankFigureSchema.nullish(),
  answerKind: z.literal('input').nullish(),
  answerFormat: z
    .object({
      kind: z.string(),
      variables: z.array(z.string()),
      tolerance: z.string().nullable(),
    })
    .nullish(),
  hint: z.string().nullish(),
});

const passageText = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()),
});
const passage = z.object({
  id: z.string(),
  kind: z.enum(['standalone', 'paired_views']),
  title: z.string(),
  paragraphs: z.array(z.string()).nullable(),
  textA: passageText.nullable(),
  textB: passageText.nullable(),
  attribution: z.string().nullable(),
});

export const sessionSchema = z.object({
  id: z.uuid(),
  kind,
  unitSlug: z.string().nullable(),
  sectionSlug: z.string().nullable(),
  sequence: count,
  answeredItemIds: z.array(z.string()),
  questions: z.array(question),
  passages: z.array(passage),
  total: count,
  serverNow: instantSchema,
  deadlineAt: instantSchema.nullable(),
  finishedAt: instantSchema.nullable(),
});

export const answerInputSchema = z.object({
  itemId: z.string().min(1).max(120),
  answer: z.string().max(300).nullable(),
  hintUsed: z.boolean(),
  sequence: z.number().int().min(1).max(10000),
});
const grade = z.object({
  itemId: z.string(),
  isCorrect: z.boolean(),
  correctAnswer: z.string(),
  explanation: z.string().nullable(),
  solution: z.string(),
  mistake: z.string().nullable(),
});
export const answerReceiptSchema = z.object({
  itemId: z.string(),
  sequence: z.number().int().positive(),
  isCorrect: z.boolean().nullable(),
  feedback: grade.nullable(),
  similar: question.nullable(),
  passages: z.array(passage).default([]),
  nextQuestions: z.array(question).default([]),
});

const assessment = z.object({
  slug: z.string(),
  correct: count,
  samples: count,
  assessment: assessmentSchema,
});
export const diagnosticSchema = z.object({
  finishedAt: instantSchema,
  sections: z.array(assessment),
  subjects: z.array(assessment),
  abilities: z.array(
    z.object({
      subjectSlug: subjectSchema,
      bankSection: z.string(),
      theta: z.number(),
      samples: count,
    }),
  ),
  forecast: estimateSchema,
  recommendedDailyMinutes: count,
});
export const sessionResultSchema = z.object({
  id: z.uuid(),
  kind,
  correct: count,
  total: count,
  passed: z.boolean(),
  unitState: unitStateSchema.nullable(),
  sectionState: sectionStateSchema.nullish(),
  unitClosed: z.boolean().default(false),
  sectionClosed: z.boolean().default(false),
  unlockedUnits: z.array(z.string()).default([]),
  xp: count.default(0),
  streakCurrent: count.nullish(),
  diagnostic: diagnosticSchema.nullish(),
  reviews: z.array(grade).default([]),
});

export const theorySchema = z.object({
  unitSlug: z.string(),
  blocks: z.array(theoryBlockSchema),
  examples: z.array(
    z.object({ question, correctAnswer: z.string(), solution: z.string() }),
  ),
  passages: z.array(passage),
});

export type LearnSessionKind = z.infer<typeof kind>;
export type LearnSession = z.infer<typeof sessionSchema> & {
  observedAt: number;
  similarId?: string;
};
export type LearnQuestion = z.infer<typeof question>;
export type LearnPassage = z.infer<typeof passage>;
export type LearnAnswer = z.infer<typeof answerInputSchema>;
export type LearnReceipt = z.infer<typeof answerReceiptSchema>;
export type LearnResult = z.infer<typeof sessionResultSchema>;
export type LearnDiagnostic = z.infer<typeof diagnosticSchema>;
