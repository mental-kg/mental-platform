import type { QueryClient } from '@tanstack/react-query';
import {
  learnMeOptions,
  learnUnitOptions,
  learnPathOptions,
  learnTodayOptions,
  learnDiagnosticOptions,
  learnSubjectFromSlug,
  type LearnPath,
  type LearnResult,
  type LearnSession,
} from '@/entities/learning-path';

import { pathUnlockKey, type PendingPathUnlock } from './path-unlock';

export const learnPlanBeforeFinishKey = [
  'learn',
  'plan-before-finish',
] as const;

export const learnResultKey = (id: string) => ['learn', 'result', id] as const;

export function pathAfterFinish(
  path: LearnPath,
  session: LearnSession,
  outcome: LearnResult,
): LearnPath {
  return {
    ...path,
    sections: path.sections.map((section) => ({
      ...section,
      sectionTest:
        section.slug === session.sectionSlug && outcome.sectionState
          ? { ...section.sectionTest, status: outcome.sectionState }
          : section.sectionTest,
      units: section.units.map((unit) => {
        if (unit.slug === session.unitSlug && outcome.unitState) {
          return {
            ...unit,
            state: outcome.unitState,
            closedByTest: outcome.unitState === 'closed_by_test',
          };
        }
        return outcome.unlockedUnits.includes(unit.slug) &&
          unit.state === 'locked'
          ? { ...unit, state: 'available', reason: null }
          : unit;
      }),
    })),
  };
}

export function updateLearnAfterFinish(
  client: QueryClient,
  session: LearnSession,
  outcome: LearnResult,
) {
  client.setQueryData(learnResultKey(session.id), outcome);
  if (session.finishedAt) return;
  const subject = learnSubjectFromSlug(session.sectionSlug ?? session.unitSlug);
  if (subject) {
    const before = client.getQueryData(learnPathOptions(subject).queryKey);
    if (outcome.unitClosed && session.unitSlug && before) {
      const unit = client.getQueryData(
        learnUnitOptions(session.unitSlug).queryKey,
      );
      client.setQueryData<PendingPathUnlock>(pathUnlockKey(subject), {
        before,
        closed: session.unitSlug,
        previousStep: unit?.currentStep ?? session.kind,
      });
    }
    client.setQueryData(
      learnPathOptions(subject).queryKey,
      (previous) => previous && pathAfterFinish(previous, session, outcome),
    );
  }
  const slug = session.unitSlug;
  const streak = outcome.streakCurrent;
  if (streak != null) {
    client.setQueryData(
      learnMeOptions().queryKey,
      (previous) =>
        previous && {
          ...previous,
          streak: {
            ...previous.streak,
            current: streak,
            best: Math.max(streak, previous.streak.best),
            activeToday: true,
          },
        },
    );
  }
  const planBeforeFinish = client.getQueryData(learnTodayOptions().queryKey);
  if (planBeforeFinish)
    client.setQueryData(learnPlanBeforeFinishKey, planBeforeFinish);
  client.setQueryData(
    learnTodayOptions().queryKey,
    (previous) =>
      previous && {
        ...previous,
        items: previous.items.map((item) => {
          const completed =
            (item.kind === 'review_mix' && outcome.kind === 'warmup') ||
            (item.kind === 'section_test' &&
              outcome.kind === 'section_test' &&
              item.sectionSlug === session.sectionSlug) ||
            (item.kind === 'base_check' &&
              outcome.kind === 'base_check' &&
              item.unitSlug === slug) ||
            (item.kind === 'unit_step' &&
              item.unitSlug === slug &&
              item.step === outcome.kind);
          return completed ? { ...item, status: 'done' as const } : item;
        }),
      },
  );
  if (outcome.diagnostic)
    client.setQueryData(learnDiagnosticOptions().queryKey, outcome.diagnostic);
  const kinds = new Set([
    'me',
    'path',
    'subjects',
    'unit',
    'plan',
    'mistakes',
    'forecast',
    'diagnostic',
  ]);
  void client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === 'learn' &&
      typeof queryKey[1] === 'string' &&
      kinds.has(queryKey[1]),
  });
}
