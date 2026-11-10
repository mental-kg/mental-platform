import { z } from 'zod';

export const comparisonOptionSchema = z.enum(['A', 'B', 'C', 'D']);
export const comparisonOptions = [
  { id: 'A', letter: 'А', text: 'Величина в колонке А больше' },
  { id: 'B', letter: 'Б', text: 'Величина в колонке Б больше' },
  { id: 'C', letter: 'В', text: 'Величины равны' },
  { id: 'D', letter: 'Г', text: 'Недостаточно информации для сравнения' },
] as const;
export const mathContentSchema = z.object({
  format: z.enum(['plain', 'latex']),
  value: z.string().min(1).max(2000),
});
export const comparisonQuestionSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(1).max(30),
  type: z.literal('quantity_comparison'),
  topic: z.string().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  context: mathContentSchema.nullable(),
  columnA: mathContentSchema,
  columnB: mathContentSchema,
  diagram: z
    .object({
      type: z.literal('right_triangle'),
      legs: z.tuple([
        z.number().positive().max(10000),
        z.number().positive().max(10000),
      ]),
      showHypotenuse: z.string().min(1).max(20),
    })
    .nullable(),
});
export const comparisonQuestionsSchema = z
  .array(comparisonQuestionSchema)
  .length(30)
  .refine(
    (items) =>
      new Set(items.map((item) => item.id)).size === 30 &&
      items.every((item, index) => item.order === index + 1),
    'Expected unique ordered questions 1–30',
  );
export type ComparisonQuestion = z.infer<typeof comparisonQuestionSchema>;
export const topicNames: Record<string, string> = {
  fractions: 'Дроби',
  powers: 'Степени',
  inequalities: 'Неравенства',
  arithmetic: 'Арифметика',
  percentages: 'Проценты',
  integers: 'Целые числа',
  roots: 'Корни',
  algebra: 'Алгебра',
  equations: 'Уравнения',
  ratios: 'Отношения',
  functions: 'Функции',
  sequences: 'Последовательности',
  geometry: 'Геометрия',
  trigonometry: 'Тригонометрия',
  logarithms: 'Логарифмы',
  custom_operation: 'Новые операции',
};
