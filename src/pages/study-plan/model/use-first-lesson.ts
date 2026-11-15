import { useState, useSyncExternalStore } from 'react';
import type { Session } from '@/entities/session';
import {
  finishFirstVisit,
  firstVisitKey,
  isFirstVisitDone,
  subscribeFirstVisit,
} from './first-lesson';

export function useFirstLesson(
  requested: boolean,
  session: Session | null | undefined,
) {
  const key = firstVisitKey(session);
  const [dismissedKey, setDismissedKey] = useState<string | null>();
  const done = useSyncExternalStore(
    subscribeFirstVisit,
    () => isFirstVisitDone(key),
    () => false,
  );
  return {
    visible: requested && Boolean(session) && !done && dismissedKey !== key,
    dismiss: () => {
      setDismissedKey(key);
      finishFirstVisit(key);
    },
  };
}
