import { z } from 'zod';

export const subjectSchema = z.enum([
  'math',
  'analogies',
  'grammar',
  'reading',
]);
export type LearnSubject = z.infer<typeof subjectSchema>;
export const instantSchema = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();

export const assessmentSchema = z.enum([
  'strong',
  'medium',
  'gap',
  'insufficient',
]);
const character = z.object({
  slug: z.string(),
  name: z.string(),
  isActive: z.boolean(),
});
const subject = z.object({
  slug: subjectSchema,
  title: z.string(),
  ortPart: z.enum(['math', 'verbal_logic', 'grammar']),
  published: z.boolean(),
  character,
  unitsClosed: count,
  unitsTotal: count,
  assessment: assessmentSchema,
});
export const subjectsSchema = z.object({ items: z.array(subject) });

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const color = z.object({ name: z.string(), main: hex, shadow: hex, on: hex });
const animation = z.object({
  key: z.string(),
  name: z.string(),
  loop: z.string().nullable(),
  tap: z.string().nullable(),
});

export const unitStateSchema = z.enum([
  'locked',
  'available',
  'entry',
  'learning',
  'mini_test',
  'fixing',
  'closed',
  'closed_by_test',
  'paused',
  'needs_help',
  'reopened',
]);
export const sectionStateSchema = z.enum([
  'open',
  'test_available',
  'rework',
  'passed',
]);

export const unitSchema = z.object({
  slug: z.string(),
  number: z.number().int().positive(),
  title: z.string(),
  color,
  animationKey: z.string(),
  characterAnimation: animation,
  state: unitStateSchema,
  closedByTest: z.boolean(),
  reason: z.string().nullable(),
});
export const unitDetailsSchema = unitSchema.extend({
  sectionSlug: z.string(),
  subjectSlug: subjectSchema,
  currentStep: z.string().nullable(),
  nextStep: z.string().nullable(),
  prerequisites: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      state: unitStateSchema,
    }),
  ),
});
const section = z.object({
  slug: z.string(),
  label: z.string(),
  title: z.string(),
  assessment: assessmentSchema,
  sectionTest: z.object({
    title: z.string(),
    color,
    animationKey: z.string(),
    characterAnimation: animation,
    status: sectionStateSchema,
  }),
  units: z.array(unitSchema),
});
export const pathSchema = z.object({
  subject,
  version: z.number().int().positive(),
  sections: z.array(section),
});

export const theoryBlockSchema = z.object({
  kind: z.string(),
  text: z.string(),
  steps: z.array(z.string()),
  itemId: z.string().nullish(),
  url: z.string().nullish(),
});
export const librarySchema = z.object({
  subject: subjectSchema,
  units: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      sectionSlug: z.string(),
      source: z.object({ book: z.string(), startPage: count }),
      theory: z.array(theoryBlockSchema),
    }),
  ),
});

const planItem = z.object({
  key: z.string(),
  kind: z.enum([
    'unit_step',
    'section_test',
    'review_mix',
    'mock',
    'base_check',
  ]),
  status: z.enum(['pending', 'done']),
  reason: z.string(),
  reasonCode: z.string().nullish(),
  minutes: count,
  subjectSlug: subjectSchema.nullable(),
  unitSlug: z.string().nullable(),
  sectionSlug: z.string().nullable(),
  step: z.string().nullable(),
});
export const dailyPlanSchema = z.object({
  day: z.iso.date(),
  dailyMinutes: count,
  plannedMinutes: count,
  outlook: z.string().nullable(),
  items: z.array(planItem),
});
export const learnMeSchema = z.object({
  xp: count,
  streak: z.object({
    current: count,
    best: count,
    activeToday: z.boolean(),
    lastActive: z.iso.date().nullable(),
    freezesLeft: count,
  }),
  dailyMinutes: count,
  daysUntilExam: z.number().int().nullable(),
});

export const estimateSchema = z.object({
  lower: count,
  upper: count,
  notice: z.string(),
  official: z.literal(false),
});
export const forecastSchema = z.object({
  estimate: estimateSchema,
  history: z.array(
    z.object({
      lower: count,
      upper: count,
      source: z.string(),
      at: instantSchema,
    }),
  ),
  focusUnits: z.array(z.string()),
});

export const mistakesSchema = z.object({
  groups: z.array(
    z.object({
      code: z.string(),
      items: z.array(
        z.object({
          itemId: z.string(),
          unitSlug: z.string().nullable(),
          source: z.string(),
          correctDays: count,
        }),
      ),
    }),
  ),
});

export type LearnMe = z.infer<typeof learnMeSchema>;
export type LearnUnit = z.infer<typeof unitSchema>;
export type LearnUnitDetails = z.infer<typeof unitDetailsSchema>;
export type LearnSection = z.infer<typeof section>;
export type LearnPath = z.infer<typeof pathSchema>;
export type LearnPlanItem = z.infer<typeof planItem>;
export type LearnPlan = z.infer<typeof dailyPlanSchema>;
export type LearnSubjects = z.infer<typeof subjectsSchema>;
export type LearnTheoryBlock = z.infer<typeof theoryBlockSchema>;
export type LearnForecast = z.infer<typeof forecastSchema>;
export type LearnMistakes = z.infer<typeof mistakesSchema>;
