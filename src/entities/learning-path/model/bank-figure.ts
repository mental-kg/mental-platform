import { z } from 'zod';

const coordinate = z.number().min(-1000).max(1000);
const vec = z.tuple([coordinate, coordinate]);
const interval = vec.refine(([min, max]) => min < max);
const role = z.enum(['given', 'unknown', 'aux']).nullish();
const label = z.string().max(32).nullish();
const attach = z.enum(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']).nullish();
const dashed = z.literal(true).nullish();
const fn = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('linear'), k: coordinate, b: coordinate }),
  z.object({
    kind: z.literal('quadratic'),
    a: coordinate,
    b: coordinate,
    c: coordinate,
  }),
  z.object({ kind: z.literal('points'), points: z.array(vec).min(2).max(200) }),
]);
const element = z.discriminatedUnion('type', [
  z.object({ type: z.literal('point'), role, at: vec, label, attach }),
  z.object({
    type: z.literal('segment'),
    role,
    start: vec,
    end: vec,
    label,
    dashed,
  }),
  z.object({
    type: z.literal('line'),
    role,
    through: z.tuple([vec, vec]),
    label,
    dashed,
  }),
  z.object({ type: z.literal('vector'), role, start: vec, end: vec, label }),
  z.object({
    type: z.literal('polygon'),
    role,
    points: z.array(vec).min(3).max(12),
    dashed,
  }),
  z.object({
    type: z.literal('circle'),
    role,
    center: vec,
    radius: coordinate.positive(),
    dashed,
  }),
  z.object({
    type: z.literal('function'),
    role,
    fn,
    domain: interval.nullish(),
    label,
  }),
  z.object({
    type: z.literal('angle'),
    role,
    vertex: vec,
    start: vec,
    end: vec,
    right: z.literal(true).nullish(),
    label,
  }),
  z.object({
    type: z.literal('text'),
    role,
    at: vec,
    text: z.string().min(1).max(32),
    attach,
  }),
]);

export const bankFigureSchema = z.object({
  version: z.literal(1),
  axes: z.boolean(),
  view: z.object({ x: interval, y: interval }),
  elements: z.array(element).min(1).max(40),
});
export type BankFigure = z.infer<typeof bankFigureSchema>;
export type BankFigureElement = z.infer<typeof element>;
