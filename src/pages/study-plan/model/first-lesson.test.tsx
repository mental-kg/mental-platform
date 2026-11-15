import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { planStatusSchema, type PlanTask } from '@/entities/study-plan';
import type { Session } from '@/entities/session';
import { firstActionableLesson, firstVisitKey } from './first-lesson';
import { useFirstLesson } from './use-first-lesson';

const session: Session = {
  name: 'Айбек',
  phone: '+996******123',
  email: null,
  grade: 11,
  goal: null,
  subjects: [],
  account_status: 'active',
  study_access: true,
  role: 'student',
};
const lesson: PlanTask = {
  id: 'lesson-1',
  title: 'Доли и проценты',
  unitId: 'math',
  subject: 'Математика',
  kind: 'theory',
  minutes: 5,
  due: '2026-11-15',
  status: 'new',
  body: 'Содержание первого урока',
  theory: [],
  questions: [],
};

afterEach(() => vi.restoreAllMocks());

describe('first lesson guidance', () => {
  it('selects real unfinished content and skips empty or completed tasks', () => {
    expect(
      firstActionableLesson([
        { ...lesson, id: 'complete', status: 'proficient' },
        { ...lesson, id: 'empty', body: '' },
        { ...lesson, id: 'no-questions', kind: 'exercise' },
        lesson,
      ])?.id,
    ).toBe(lesson.id);
    for (const status of planStatusSchema.options.filter((value) =>
      ['proficient', 'mastered'].includes(value),
    )) {
      expect(firstActionableLesson([{ ...lesson, status }])).toBeUndefined();
    }
    expect(firstActionableLesson([])).toBeUndefined();
  });

  it('does not show for a normal visit or while authentication is unresolved', () => {
    const { result, rerender } = renderHook<
      ReturnType<typeof useFirstLesson>,
      { first: boolean; profile: Session | undefined }
    >(
      ({ first, profile }: { first: boolean; profile: Session | undefined }) =>
        useFirstLesson(first, profile),
      {
        initialProps: { first: false, profile: session },
      },
    );
    expect(result.current.visible).toBe(false);
    rerender({ first: true, profile: undefined });
    expect(result.current.visible).toBe(false);
    rerender({ first: true, profile: session });
    expect(result.current.visible).toBe(true);
  });

  it('keeps dismissals after remount, without hiding guidance for another profile', () => {
    const profile = { ...session, phone: '+996******456' };
    const { result, unmount } = renderHook(() => useFirstLesson(true, profile));
    expect(result.current.visible).toBe(true);
    act(() => {
      result.current.dismiss();
    });
    expect(result.current.visible).toBe(false);
    const key = firstVisitKey(profile);
    expect(key).not.toBeNull();
    expect(localStorage.getItem(key ?? '')).toBe('done');
    expect(key).not.toContain('Айбек');
    expect(key).not.toContain('456');
    unmount();
    const again = renderHook(() => useFirstLesson(true, profile));
    expect(again.result.current.visible).toBe(false);
    const another = renderHook(() =>
      useFirstLesson(true, { ...session, phone: '+996******789' }),
    );
    expect(another.result.current.visible).toBe(true);
    expect(firstVisitKey({ ...profile, goal: '200 баллов', grade: 10 })).toBe(
      key,
    );
  });

  it('can dismiss with blocked browser storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    const { result } = renderHook(() =>
      useFirstLesson(true, { ...session, phone: '+996******999' }),
    );
    expect(result.current.visible).toBe(true);
    act(() => {
      result.current.dismiss();
    });
    expect(result.current.visible).toBe(false);
  });
});
