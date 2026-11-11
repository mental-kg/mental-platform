import { z } from 'zod';
export const previewProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Введите имя: не меньше 2 букв')
    .max(100, 'Имя должно быть короче 100 символов'),
  username: z
    .string()
    .trim()
    .min(3, 'Введите не меньше 3 символов')
    .max(40, 'Не больше 40 символов')
    .regex(
      /^[a-z0-9_.-]+$/,
      'Используйте строчные латинские буквы, цифры, точку, дефис или _',
    ),
  bio: z.string().max(240, 'Не больше 240 символов'),
  grade: z.number().int().min(1).max(11),
  city: z.string().max(100, 'Не больше 100 символов'),
  goal: z.string().max(120, 'Не больше 120 символов'),
});
export const previewSettingsSchema = z.object({
  language: z.enum(['ru', 'ky']),
  dailyGoal: z.enum(['10', '15', '20']),
  reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  reminders: z.boolean(),
  weeklyReport: z.boolean(),
  newCourses: z.boolean(),
  sound: z.boolean(),
  privateProfile: z.boolean(),
});
export const accountPreviewSchema = z.object({
  revision: z.number().int().nonnegative(),
  profile: previewProfileSchema,
  settings: previewSettingsSchema,
  stats: z.object({
    score: z.number(),
    lessons: z.number(),
    courses: z.number(),
    accuracy: z.number(),
    minutes: z.number(),
    streak: z.number(),
    totalPoints: z.number(),
  }),
  skills: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      value: z.number().min(0).max(100),
      previous: z.number().min(0).max(100),
    }),
  ),
  activity: z.array(
    z.object({ day: z.string(), minutes: z.number(), lessons: z.number() }),
  ),
  achievements: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      unlocked: z.boolean(),
      date: z.string(),
    }),
  ),
  recent: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      subject: z.string(),
      date: z.string(),
      accuracy: z.number(),
      minutes: z.number(),
    }),
  ),
  saved: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      kind: z.enum(['lesson', 'exercise', 'course']),
      subject: z.string(),
      minutes: z.number(),
      savedOn: z.string(),
      illustration: z.enum(['math', 'reading', 'analogy', 'grammar']),
      section: z.string(),
    }),
  ),
  ranking: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      city: z.string(),
      grade: z.number(),
      points: z.number(),
      monthlyPoints: z.number(),
      totalPoints: z.number(),
      change: z.number(),
      current: z.boolean(),
      skills: z.array(z.number().min(0).max(100)),
    }),
  ),
});
export type AccountPreview = z.infer<typeof accountPreviewSchema>;
export type PreviewProfile = z.infer<typeof previewProfileSchema>;
export type PreviewSettings = z.infer<typeof previewSettingsSchema>;
export const previewMutationSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('profile'),
    revision: z.number().int().nonnegative(),
    profile: previewProfileSchema,
  }),
  z.object({
    kind: z.literal('settings'),
    revision: z.number().int().nonnegative(),
    settings: previewSettingsSchema,
  }),
  z.object({
    kind: z.literal('remove-saved'),
    revision: z.number().int().nonnegative(),
    id: z.string(),
  }),
  z.object({
    kind: z.literal('restore-saved'),
    revision: z.number().int().nonnegative(),
    id: z.string(),
  }),
]);
export type PreviewMutation = z.infer<typeof previewMutationSchema>;
