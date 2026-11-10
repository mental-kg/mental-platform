import { useEffect, useState } from 'react';
import type { TimedAttempt } from '@/entities/exam-attempt';
export function remainingSeconds(attempt: TimedAttempt, now: number) {
  return Math.max(
    0,
    Math.ceil(
      (Date.parse(attempt.expiresAt) -
        Date.parse(attempt.serverNow) -
        Math.max(0, now - attempt.receivedAt)) /
        1000,
    ),
  );
}
export function useCountdown(attempt: TimedAttempt) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(performance.now());
    }, 500);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return remainingSeconds(attempt, now);
}
