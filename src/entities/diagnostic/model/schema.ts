import { z } from 'zod';
import { streakChangeSchema } from '@/shared/lib/streak-change';

export const variantSchema = z.enum(['short', 'full']);
export type DiagnosticVariant = z.infer<typeof variantSchema>;
export const answerSchema = z.object({
  option_id: z.enum(['А', 'Б', 'В', 'Г', 'Д']),
  sequence: z.number().int().positive(),
});
export const metadataSchema = z.object({
  exam_id: z.string(),
  variant: variantSchema,
  title: z.string(),
  question_count: z.number().int().positive(),
  maximum_duration_sec: z.number().positive(),
  available_locales: z.array(z.string()),
  regions: z.array(z.string()),
  sections: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      duration_sec: z.number().positive(),
      count: z.number().int().positive(),
    }),
  ),
});
export const profileSchema = z.object({
  full_name: z.string().trim().min(3, 'Введите имя и фамилию.').max(100),
  phone: z.string().regex(/^\+996\d{9}$/, 'Введите номер +996 и 9 цифр.'),
  school_number: z
    .string()
    .transform((value) => value.replace(/^ +| +$/g, '').replace(/ {2,}/g, ' '))
    .pipe(
      z
        .string()
        .min(1, 'Введите номер или название школы.')
        .max(120, 'Название школы должно быть не длиннее 120 символов.')
        .regex(
          /^[0-9A-Za-z\u0400-\u0481\u048A-\u04FF \-"«»'’“”„№.]+$/u,
          'Используйте буквы, цифры, пробел, дефис, кавычки, № и точку.',
        ),
    ),
  region: z.enum(
    [
      'chuy',
      'osh',
      'jalal-abad',
      'naryn',
      'talas',
      'issyk-kul',
      'batken',
      'bishkek',
    ],
    { error: 'Выберите регион.' },
  ),
});
export const snapshotSchema = z.object({
  id: z.uuid(),
  variant: variantSchema.nullable(),
  exam_id: z.string().optional(),
  status: z.enum(['in_progress', 'completed', 'expired']),
  revision: z.number().int(),
  server_now: z.iso.datetime({ offset: true }),
  current_section_id: z.string().nullable(),
  streak: streakChangeSchema.nullish(),
  sections: z.array(
    z.object({
      id: z.string(),
      status: z.string(),
      deadline_at: z.iso.datetime({ offset: true }).nullable(),
      answered_count: z.number().int(),
      can_complete_early: z.boolean(),
    }),
  ),
  answers: z.record(z.string(), answerSchema),
  navigation: z
    .object({ question_id: z.string().nullable(), sequence: z.number().int() })
    .nullish()
    .transform((value) => value ?? { question_id: null, sequence: 0 }),
});
export const questionSchema = z.object({
  id: z.string(),
  type: z.string(),
  stem: z.string(),
  condition: z.string().nullish(),
  column_a: z.string().nullish(),
  column_b: z.string().nullish(),
  passage_id: z.string().nullish(),
  topic: z.string().optional(),
  options: z
    .array(z.object({ id: answerSchema.shape.option_id, text: z.string() }))
    .min(2),
});
const textSchema = z.object({
  title: z.string().optional(),
  paragraphs: z.array(z.string()),
});
const passageSchema = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.string().optional(),
  paragraphs: z.array(z.string()).nullish(),
  textA: textSchema.nullish(),
  textB: textSchema.nullish(),
  text_a: textSchema.nullish(),
  text_b: textSchema.nullish(),
});
export const questionsSchema = z.object({
  section_id: z.string(),
  questions: z.array(questionSchema),
  passages: z.array(passageSchema).default([]),
});
export const reviewsSchema = z.object({
  items: z.array(
    z.object({
      question: questionSchema,
      passage: passageSchema.nullish(),
      outcome: z.enum(['correct', 'incorrect', 'skipped']),
      correct_option_id: answerSchema.shape.option_id,
      explanation: z.string(),
    }),
  ),
  page: z.number().int().positive(),
  total_pages: z.number().int().nonnegative(),
  locked_count: z.number().int().nonnegative(),
});
export const resultSchema = z.object({
  score: z.object({
    points: z.number(),
    maximum_points: z.number().positive(),
    official: z.boolean(),
    score_kind: z.string(),
    disclaimer: z.string(),
  }),
  summary: z.object({
    total: z.number().positive(),
    correct: z.number(),
    incorrect: z.number(),
    skipped: z.number(),
    percent: z.number(),
    duration_sec: z.number(),
  }),
  sections: z.array(
    z.object({
      section_id: z.string(),
      title: z.string(),
      total: z.number().positive(),
      correct: z.number(),
    }),
  ),
  skills_preview: z
    .array(
      z.object({ topic: z.string(), total: z.number(), correct: z.number() }),
    )
    .default([]),
});
export const consentSchema = z.object({
  version: z.string(),
  text: z.string(),
  stored_outside_kg: z.boolean(),
});
export type DiagnosticSnapshot = z.infer<typeof snapshotSchema>;
export type DiagnosticAnswer = z.infer<typeof answerSchema>;
export type DiagnosticQuestion = z.infer<typeof questionSchema>;
export type DiagnosticMetadata = z.infer<typeof metadataSchema>;
export type DiagnosticProfile = z.infer<typeof profileSchema>;
