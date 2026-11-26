import {
  learnSubjectFromSlug,
  type LearnPlan,
  type LearnPlanItem,
  type LearnPath,
  type LearnMistakes,
  type LearnStart,
} from '@/entities/learning-path';

export const scoreLimit = 245;
export const scorePercent = (score: number) =>
  (Math.min(scoreLimit, Math.max(0, score)) / scoreLimit) * 100;
export const lowForecast = (lower: number, upper: number) =>
  upper - lower > 60 || lower > upper || upper > scoreLimit;
export const reasonLabels: Readonly<Record<string, string>> = {
  continue: 'Продолжить начатое',
  next_unit: 'Новый юнит',
  gap: 'Пробел из диагностики',
  review: 'Повтор',
  mistakes: 'Ошибки',
  section_test: 'Тест секции',
  mock: 'Пробный ОРТ',
  reopened: 'Доработать',
};
export function planRows(items: LearnPlanItem[]) {
  const rows = new Map<string, LearnPlanItem>();
  const keys = new Set<string>();
  for (const item of items) {
    if (keys.has(item.key)) continue;
    keys.add(item.key);
    const id = item.unitSlug ? item.kind + ':' + item.unitSlug : item.key;
    const earlier = rows.get(id);
    if (!earlier || (earlier.status === 'done' && item.status === 'pending'))
      rows.set(id, item);
  }
  return [...rows.values()];
}
export function plannedMinutes(plan: LearnPlan) {
  const items = [
    ...new Map(plan.items.map((item) => [item.key, item])).values(),
  ];
  return Math.min(
    plan.plannedMinutes,
    items.reduce(
      (sum, item) => sum + (item.status === 'done' ? item.minutes : 0),
      0,
    ),
  );
}
export function newlyDone(previous: LearnPlan, current: LearnPlan) {
  if (previous.day !== current.day) return [];
  const pending = new Set(
    previous.items
      .filter((item) => item.status === 'pending')
      .map((item) => item.key),
  );
  return current.items
    .filter((item) => item.status === 'done' && pending.has(item.key))
    .map((item) => item.key);
}
export function planInfo(
  item: LearnPlanItem,
  paths: readonly LearnPath[],
): { icon: string; title: string; action: LearnStart | null } {
  const path = paths.find((p) => p.subject.slug === item.subjectSlug);
  const section = path?.sections.find((s) => s.slug === item.sectionSlug);
  const unit = path?.sections
    .flatMap((s) => s.units)
    .find((u) => u.slug === item.unitSlug);
  switch (item.kind) {
    case 'section_test':
      return {
        icon: 'badge-test',
        title: section?.title ?? 'Тест секции',
        action: item.sectionSlug
          ? { kind: 'section', slug: item.sectionSlug }
          : null,
      };
    case 'review_mix':
      return {
        icon: 'badge-warmup',
        title: 'Разминка',
        action: { kind: 'warmup' },
      };
    case 'mock':
      return {
        icon: 'badge-mock',
        title: 'Пробный ОРТ',
        action: null,
      };
    case 'base_check':
      return {
        icon: 'badge-diagnostic',
        title: unit ? 'Основы · ' + unit.title : 'Проверка основ',
        action: item.unitSlug
          ? { kind: 'base_check', slug: item.unitSlug }
          : null,
      };
    case 'unit_step':
      return {
        icon: 'badge-' + (item.subjectSlug ?? 'test'),
        title: unit?.title ?? 'Учебный шаг',
        action: item.unitSlug ? { kind: 'unit', slug: item.unitSlug } : null,
      };
  }
}
export function mistakeSummary(
  data: LearnMistakes,
  paths: readonly LearnPath[],
) {
  const seen = new Set<string>();
  const subjects = new Map<string, number>();
  for (const group of data.groups)
    for (const item of group.items) {
      if (seen.has(item.itemId)) continue;
      seen.add(item.itemId);
      const slug = learnSubjectFromSlug(item.unitSlug);
      if (slug) subjects.set(slug, (subjects.get(slug) ?? 0) + 1);
    }
  const names = {
    math: 'Математика',
    analogies: 'Аналогии',
    grammar: 'Грамматика',
    reading: 'Чтение',
  } as const;
  return {
    count: seen.size,
    labels: Object.entries(names).flatMap(([slug, name]) => {
      const count = subjects.get(slug);
      return count
        ? [
            (paths.find((p) => p.subject.slug === slug)?.subject.title ??
              name) +
              ' ' +
              String(count),
          ]
        : [];
    }),
  };
}
