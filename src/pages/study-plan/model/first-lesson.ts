import { isComplete, type PlanTask } from '@/entities/study-plan';
import type { Session } from '@/entities/session';

export function firstActionableLesson(tasks: PlanTask[]) {
  return tasks.find(
    (task) =>
      !isComplete(task) &&
      (task.kind === 'theory'
        ? Boolean(task.body.trim() || task.theory.length || task.video)
        : task.questions.length > 0),
  );
}

// /me currently exposes masked contacts rather than an account ID. Use a
// fingerprint of identity fields only; never store contacts or auth tokens.
export function firstVisitKey(session: Session | null | undefined) {
  if (!session || (!session.phone && !session.email)) return null;
  const identity = JSON.stringify([
    session.phone,
    session.email,
    session.name?.trim().toLocaleLowerCase() ?? '',
  ]);
  let hash = 2166136261;
  for (const character of identity) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return `mental:first-visit:v1:${(hash >>> 0).toString(36)}`;
}

const dismissedInTab = new Set<string>();
const changeEvent = 'mental:first-visit-change';

export function isFirstVisitDone(key: string | null) {
  if (!key) return false;
  if (dismissedInTab.has(key)) return true;
  try {
    return window.localStorage.getItem(key) === 'done';
  } catch {
    return false;
  }
}

export function finishFirstVisit(key: string | null) {
  if (key) {
    dismissedInTab.add(key);
    try {
      window.localStorage.setItem(key, 'done');
    } catch {
      // A blocked storage backend must not prevent opening a real lesson.
    }
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function subscribeFirstVisit(listener: () => void) {
  window.addEventListener('storage', listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener(changeEvent, listener);
  };
}
