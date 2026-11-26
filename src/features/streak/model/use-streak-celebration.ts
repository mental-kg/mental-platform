import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { StreakChange } from '@/shared/lib/streak-change';
import { refreshStreak } from './streak';
import { queueStreakReplay } from './use-streak-replay';

export function useStreakCelebration() {
  const client = useQueryClient();
  const [active, setActive] = useState<StreakChange>();
  const onContinue = useRef<(() => void) | undefined>(undefined);
  const shown = useRef<string | undefined>(undefined);

  function continueAfterResult(
    change: StreakChange | null | undefined,
    next: () => void,
  ) {
    if (!change?.extendedToday) {
      next();
      return;
    }
    if (shown.current === change.date) {
      if (!onContinue.current) next();
      return;
    }
    shown.current = change.date;
    onContinue.current = next;
    setActive(change);
  }

  function acknowledge() {
    if (!active) return;
    queueStreakReplay(client, active);
    refreshStreak(client);
    setActive(undefined);
    const next = onContinue.current;
    onContinue.current = undefined;
    next?.();
  }

  return { active, continueAfterResult, acknowledge };
}
