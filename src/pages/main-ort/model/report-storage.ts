import { z } from 'zod';

const previewSchema = z.object({ version: z.literal(1), enabled: z.boolean() });
const planSchema = z.object({
  version: z.literal(1),
  completedDays: z.array(z.number().int().min(1).max(7)),
});

export function previewKey(attemptId: string) {
  return `mental-academy:ort:premium-preview:v1:${attemptId}`;
}

export function planKey(attemptId: string) {
  return `mental-academy:ort:plan:v1:${attemptId}`;
}

export function readPreview(attemptId: string) {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(previewKey(attemptId));
    if (!raw) return false;
    const data: unknown = JSON.parse(raw);
    return previewSchema.safeParse(data).data?.enabled ?? false;
  } catch {
    return false;
  }
}

export function savePreview(attemptId: string) {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(
      previewKey(attemptId),
      JSON.stringify({ version: 1, enabled: true }),
    );
    return true;
  } catch {
    return false;
  }
}

export function readPlanDays(attemptId: string) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(planKey(attemptId));
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    return planSchema.safeParse(data).data?.completedDays ?? [];
  } catch {
    return [];
  }
}

export function savePlanDays(attemptId: string, days: number[]) {
  if (typeof window === 'undefined') return false;
  const parsed = planSchema.safeParse({ version: 1, completedDays: days });
  if (!parsed.success) return false;
  try {
    localStorage.setItem(planKey(attemptId), JSON.stringify(parsed.data));
    return true;
  } catch {
    return false;
  }
}
