import { ApiError, errorMessage } from '@/shared/api';
import {
  subjectSchema,
  type LearnPlan,
  type LearnPath,
  type LearnUnit,
} from './catalog';

export function selectLearnSubject(
  subject: string | undefined,
  plan: LearnPlan | undefined,
) {
  if (subject !== undefined) {
    const parsed = subjectSchema.safeParse(subject);
    return parsed.success ? parsed.data : 'math';
  }
  return (
    plan?.items.find((item) => item.status === 'pending' && item.subjectSlug)
      ?.subjectSlug ?? 'math'
  );
}

export const unitClosed = (state: LearnUnit['state']) =>
  state === 'closed' || state === 'closed_by_test';
export const unitLocked = (state: LearnUnit['state']) =>
  state === 'locked' || state === 'paused';

export function currentLearnUnit(
  path: LearnPath | undefined,
  plan: LearnPlan | undefined,
) {
  const units = path?.sections.flatMap((section) => section.units) ?? [];
  const planned = plan?.items.find(
    (item) =>
      item.status === 'pending' &&
      item.kind === 'unit_step' &&
      item.subjectSlug === path?.subject.slug,
  );
  return (
    units.find(
      (unit) =>
        unit.slug === planned?.unitSlug &&
        !unitLocked(unit.state) &&
        !unitClosed(unit.state),
    ) ??
    units.find(
      (unit) =>
        !unitLocked(unit.state) &&
        !unitClosed(unit.state) &&
        unit.state !== 'available',
    ) ??
    units.find((unit) => unit.state === 'available')
  );
}

export function learnSubjectFromSlug(slug: string | null | undefined) {
  const parsed = subjectSchema.safeParse(slug?.split('-')[0]);
  return parsed.success ? parsed.data : undefined;
}

export function mistakeCount(
  mistakes: { groups: { items: unknown[] }[] } | undefined,
) {
  return (
    mistakes?.groups.reduce((total, group) => total + group.items.length, 0) ??
    0
  );
}

export function learnErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'math_input_invalid':
        return 'Проверьте запись ответа и повторите.';
      case 'learn_bank_unavailable':
        return 'Пока не хватает заданий для этого занятия.';
      case 'learn_step_unavailable':
        return 'Этот шаг уже изменился. Откройте текущий шаг на пути.';
      case 'learn_diagnostic_cooldown':
        return 'Повторная диагностика пока недоступна.';
      case 'learn_section_retry_unavailable':
        return 'Пересдача пока недоступна. Откройте юниты на пути.';
      case 'learn_session_incomplete':
        return 'Сначала ответьте на оставшиеся вопросы.';
    }
    if (error.status === 409 || error.status === 422)
      return 'Не удалось принять действие. Проверьте текущее состояние и повторите.';
  }
  return errorMessage(error);
}
