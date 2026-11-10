import { useEffect } from 'react';
import { Clock3 } from 'lucide-react';
import type { TimedAttempt } from '@/entities/exam-attempt';
import { useCountdown } from '../model/use-countdown';
export function ExamTimer({
  attempt,
  onExpire,
}: {
  attempt: TimedAttempt;
  onExpire: () => void;
}) {
  const seconds = useCountdown(attempt);
  useEffect(() => {
    if (seconds === 0) onExpire();
  }, [seconds, onExpire]);
  return (
    <span
      className={`timer ${seconds < 60 ? 'timer-warning' : seconds <= 300 ? 'timer-caution' : ''}`}
      aria-label={`Осталось ${String(Math.floor(seconds / 60))} минут ${String(seconds % 60)} секунд`}
    >
      <Clock3 size={18} aria-hidden="true" />
      {String(Math.floor(seconds / 60)).padStart(2, '0')}:
      {String(seconds % 60).padStart(2, '0')}
    </span>
  );
}
