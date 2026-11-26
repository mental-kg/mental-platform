import { useEffect, useState } from 'react';
import type { LearnSession } from '@/entities/learning-path';
import { remainingMs } from './session-flow';

export function useSessionClock(session: LearnSession) {
  const [tick, setTick] = useState(session.observedAt);
  const active = Boolean(session.deadlineAt && !session.finishedAt);
  useEffect(() => {
    if (!active) return;
    const update = () => {
      setTick(performance.now());
    };
    const interval = window.setInterval(update, 200);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
    };
  }, [active]);
  return remainingMs(session, tick);
}
