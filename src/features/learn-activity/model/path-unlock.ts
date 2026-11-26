import {
  unitClosed,
  unitLocked,
  type LearnPath,
  type LearnSubject,
} from '@/entities/learning-path';

export const pathUnlockKey = (subject: LearnSubject) =>
  ['learn', 'path-unlock', subject] as const;
export type PendingPathUnlock = {
  before: LearnPath;
  closed: string;
  previousStep: string | null;
};

export function findPathUnlock(pending: PendingPathUnlock, after: LearnPath) {
  const { before, closed } = pending;
  const previous = before.sections.find((section) =>
    section.units.some(
      (unit) => unit.slug === closed && !unitClosed(unit.state),
    ),
  );
  const section = after.sections.find((item) => item.slug === previous?.slug);
  if (
    !previous ||
    !section?.units.some(
      (unit) => unit.slug === closed && unitClosed(unit.state),
    )
  )
    return null;
  const locked = new Set(
    before.sections.flatMap((item) =>
      item.units
        .filter((unit) => unitLocked(unit.state))
        .map((unit) => unit.slug),
    ),
  );
  const successor = after.sections
    .flatMap((item) => item.units)
    .find((unit) => unit.state === 'available' && locked.has(unit.slug));
  const checkpoint =
    previous.sectionTest.status !== 'test_available' &&
    section.sectionTest.status === 'test_available';
  return {
    closed,
    next: checkpoint ? 'section:' + section.slug : (successor?.slug ?? null),
  };
}

export function claimPathUnlock(
  slug: string,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
) {
  const key = 'mental.path.unlock.v1.' + slug;
  if (storage.getItem(key)) return false;
  storage.setItem(key, '1');
  return true;
}
