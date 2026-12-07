import { z } from 'zod';

export const progressSectionSchema = z.enum([
  'math',
  'analogies',
  'reading',
  'grammar',
]);
const count = z.number().int().nonnegative();
const fraction = z.number().min(0).max(1);
const date = z.iso.date();
const point = count.max(245);

const forecast = z
  .object({
    low: point,
    high: point,
    point,
    scaleMin: point,
    scaleMax: point,
    goal: point.nullable(),
    examDate: date.nullable(),
    daysLeft: count.nullable(),
    monthDelta: z.number().int().nullable(),
    basis: z.enum(['none', 'diagnostic', 'practice', 'mocks']),
    mocksTaken: count,
    history: z.array(z.object({ date, point })),
  })
  .refine(
    ({ scaleMin, low, point, high, scaleMax }) =>
      scaleMin < scaleMax &&
      scaleMin <= low &&
      low <= point &&
      point <= high &&
      high <= scaleMax,
  );

const section = z.object({
  key: progressSectionSchema,
  title: z.string(),
  mastery: fraction,
  goalMastery: fraction.nullable(),
  predictedCorrect: count,
  questions: count.positive(),
  delta30d: z.number().min(-1).max(1).nullable(),
  accuracy30d: fraction.nullable(),
  accuracyWeekly: z.array(fraction).max(6),
  avgSecPerQ: z.number().nonnegative().nullable(),
  targetSecPerQ: z.number().positive(),
  answered: count,
});

const topic = z.object({
  id: z.string(),
  section: progressSectionSchema,
  title: z.string(),
  state: z.enum(['new', 'learning', 'mastered']),
  accuracy: fraction.nullable(),
  reviewInDays: count.nullable(),
  canPractice: z.boolean().optional(),
});

const weakTopic = topic
  .pick({ id: true, section: true, title: true, canPractice: true })
  .extend({
    accuracy: fraction.nullable(),
    attempts: count,
  });

const day = z.object({
  date,
  label: z.string(),
  minutes: count,
  tasks: count,
  isToday: z.boolean().optional(),
});

const mock = z.object({
  id: z.string(),
  date,
  kind: z.enum(['full', 'short']),
  score: point,
  sections: z.record(
    progressSectionSchema,
    z.object({ correct: count, questions: count }),
  ),
});

const recent = z
  .object({
    id: z.string(),
    title: z.string(),
    date,
    minutes: count,
    correct: count,
    total: count,
  })
  .refine(({ correct, total }) => correct <= total);

export const progressOverviewSchema = z.object({
  forecast,
  sections: z.array(section),
  weakTopics: z.array(weakTopic).max(3),
  topics: z.array(topic),
  week: z.object({
    days: z.array(day).length(7),
    goalMinutesPerDay: count.positive(),
    streak: count,
    accuracy: z
      .object({
        correct: count,
        total: count,
        percent: z.number().int().min(0).max(100).nullable(),
      })
      .optional(),
  }),
  mocks: z.array(mock),
  insight: z
    .object({ good: z.string(), weak: z.string(), plan: z.string() })
    .nullable(),
  recent: z.array(recent).max(5),
});

export const progressHistorySchema = z.object({
  items: z.array(recent),
  total: count,
  nextOffset: count.nullable(),
});

export type ProgressOverview = z.infer<typeof progressOverviewSchema>;
export type ProgressSection = z.infer<typeof progressSectionSchema>;
export type ProgressDay = z.infer<typeof day>;
export type ProgressSession = z.infer<typeof recent>;
