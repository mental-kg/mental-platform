import { z } from 'zod';

const coordinate = z.number().min(-1e6).max(1e6);
export const pointSchema = z.tuple([coordinate, coordinate]);
const id = z.string().min(1).max(100);
const label = z.string().max(2000);
export const figureSchema = z
  .strictObject({
    points: z
      .record(id, pointSchema)
      .refine(
        (points) =>
          Object.keys(points).length > 0 && Object.keys(points).length <= 100,
      ),
    segments: z
      .array(
        z.strictObject({
          id: id.optional(),
          from: id,
          to: id,
          dashed: z.boolean().optional(),
          label: label.optional(),
          ticks: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
        }),
      )
      .max(100)
      .optional(),
    angles: z
      .array(
        z.strictObject({
          id: id.optional(),
          at: id,
          from: id,
          to: id,
          label: label.optional(),
          right: z.boolean().optional(),
        }),
      )
      .max(100)
      .optional(),
    circles: z
      .array(
        z.strictObject({
          id: id.optional(),
          center: id,
          r: z.number().positive().max(1e6),
        }),
      )
      .max(50)
      .optional(),
    polygons: z
      .array(
        z.strictObject({ id: id.optional(), pts: z.array(id).min(3).max(100) }),
      )
      .max(50)
      .optional(),
    labels: z
      .array(
        z.strictObject({
          at: id,
          text: label,
          dx: coordinate.optional(),
          dy: coordinate.optional(),
        }),
      )
      .max(100)
      .optional(),
    notToScale: z.boolean().optional(),
  })
  .superRefine((figure, context) => {
    const refs = [
      ...(figure.segments ?? []).flatMap((s) => [s.from, s.to]),
      ...(figure.angles ?? []).flatMap((a) => [a.at, a.from, a.to]),
      ...(figure.circles ?? []).map((c) => c.center),
      ...(figure.polygons ?? []).flatMap((p) => p.pts),
      ...(figure.labels ?? []).map((l) => l.at),
    ];
    if (refs.some((ref) => !Object.hasOwn(figure.points, ref)))
      context.addIssue({ code: 'custom', message: 'Unknown figure point' });
  });
export const figureStepSchema = z.strictObject({
  show: z.array(id).max(300).optional(),
  highlight: z.array(id).max(300).optional(),
  dim: z.array(id).max(300).optional(),
  labels: z.record(id, label).optional(),
});
export const explanationStepSchema = z.strictObject({
  text: z.string().max(12000),
  figure: figureStepSchema.optional(),
});
export const graphSchema = z
  .strictObject({
    x: pointSchema.refine(([a, b]) => a < b),
    y: pointSchema.refine(([a, b]) => a < b),
    functions: z
      .array(
        z.strictObject({
          fn: z.string().min(1).max(500),
          color: z.enum(['accent', 'muted']).optional(),
        }),
      )
      .max(10)
      .optional(),
    points: z
      .array(
        z.strictObject({
          id,
          at: pointSchema,
          movable: z.boolean().optional(),
          constrain: z.enum(['x', 'y', 'none']).optional(),
          onFunction: z.number().int().nonnegative().optional(),
        }),
      )
      .max(30)
      .optional(),
    segments: z
      .array(z.tuple([id, id]))
      .max(100)
      .optional(),
    showReadout: z.boolean().optional(),
  })
  .superRefine((graph, context) => {
    const ids = (graph.points ?? []).map((p) => p.id);
    if (
      new Set(ids).size !== ids.length ||
      graph.segments?.some((s) => s.some((ref) => !ids.includes(ref))) ||
      graph.points?.some(
        (p) => p.onFunction !== undefined && !graph.functions?.[p.onFunction],
      )
    )
      context.addIssue({ code: 'custom', message: 'Invalid graph reference' });
  });
export type Pt = z.infer<typeof pointSchema>;
export type Figure = z.infer<typeof figureSchema>;
export type FigureStep = z.infer<typeof figureStepSchema>;
export type ExplanationStep = z.infer<typeof explanationStepSchema>;
export type GraphSpec = z.infer<typeof graphSchema>;

export const visualFields = {
  figure: figureSchema.optional(),
  steps: z.array(explanationStepSchema).max(100).optional(),
  graph: graphSchema.optional(),
};

export function figureIds(figure: Figure) {
  return [
    ...Object.keys(figure.points),
    ...(figure.segments ?? []).map((s) => s.id ?? `seg-${s.from}${s.to}`),
    ...(figure.angles ?? []).map(
      (a) => a.id ?? `angle-${a.from}${a.at}${a.to}`,
    ),
    ...(figure.circles ?? []).map((c) => c.id ?? `circle-${c.center}`),
    ...(figure.polygons ?? []).map((p) => p.id ?? `poly-${p.pts.join('')}`),
  ];
}

/** Recompute from the start so going backwards also restores labels and visibility. */
export function accumulateFigureSteps(
  figure: Figure,
  steps: ExplanationStep[],
  index: number,
) {
  const introduced = new Set(steps.flatMap((s) => s.figure?.show ?? []));
  const visible = new Set(
    figureIds(figure).filter((id) => !introduced.has(id)),
  );
  const highlight = new Set<string>();
  const dim = new Set<string>();
  const labels: Record<string, string> = {};
  for (const { figure: step } of steps.slice(0, index + 1)) {
    step?.show?.forEach((id) => visible.add(id));
    step?.highlight?.forEach((id) => {
      highlight.add(id);
      dim.delete(id);
    });
    step?.dim?.forEach((id) => {
      dim.add(id);
      highlight.delete(id);
    });
    Object.assign(labels, step?.labels);
  }
  return {
    visible,
    step: { highlight: [...highlight], dim: [...dim], labels },
  };
}

export function explanationSteps(text: string): ExplanationStep[] {
  // A newline within display TeX is not a new explanation step.
  const blocks = text.split(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\])/g);
  return blocks
    .flatMap((part) =>
      part.startsWith('$$') || part.startsWith('\\[')
        ? [part]
        : part.split(/\r?\n/),
    )
    .map((text) => ({ text: text.trim() }))
    .filter((step) => step.text);
}
