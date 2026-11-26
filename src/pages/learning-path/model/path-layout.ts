import type { CSSProperties } from 'react';
import type { LearnUnit } from '@/entities/learning-path';

const offsets = [0, -44, -70, -44, 0, 44, 70, 44] as const;

export function pathOffset(index: number, compact = false) {
  const offset = offsets[index % offsets.length] ?? 0;
  return compact ? offset * 0.75 : offset;
}

// Place a character at the tip of either bend, keeping room for the featured
// unit's own scene and for at least one character in a shorter section.
export function sectionSceneIndices(
  units: LearnUnit[],
  firstIndex: number,
  featuredSlug: string | undefined,
) {
  const featured = units.findIndex((unit) => unit.slug === featuredSlug);
  const scenes = new Set<number>();
  const halfTurn = offsets.length / 2;
  // Checkpoint scenes can throw props above their row. Keep two intervening
  // topics unless the student's current character belongs there.
  const lastSceneryRow = Math.max(0, units.length - 3);
  for (let i = 0; i < units.length; i++) {
    if ((firstIndex + i) % halfTurn !== halfTurn / 2) continue;
    const row = Math.min(i, lastSceneryRow);
    if (featured < 0 || Math.abs(row - featured) > 1) scenes.add(row);
  }
  if (featured >= 0) scenes.add(featured);
  if (units.length && !scenes.size) scenes.add(0);
  return scenes;
}

export function unitColors(color: LearnUnit['color']) {
  return {
    '--unit-color': color.main,
    '--unit-shadow': color.shadow,
    '--unit-on': color.on,
  } as CSSProperties;
}

export const stepLabels: Record<string, string> = {
  entry: 'Вход',
  theory: 'Теория',
  practice: 'Практика',
  mini_test: 'Мини-тест',
  fixing: 'Разбор ошибок',
  prerequisites: 'Проверка основ',
  rework_theory: 'Теория',
  rework_practice: 'Доработка',
  rework_test: 'Повторный тест',
  review: 'Повтор',
};

export function stepPosition(step: string | null | undefined) {
  return ['entry', 'theory', 'practice', 'mini_test'].indexOf(step ?? '');
}
