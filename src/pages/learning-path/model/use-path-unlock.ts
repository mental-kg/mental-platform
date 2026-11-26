import { useEffect, useState } from 'react';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import {
  learnPathOptions,
  type LearnPath,
  type LearnSubject,
} from '@/entities/learning-path';
import {
  claimPathUnlock,
  findPathUnlock,
  pathUnlockKey,
  type PendingPathUnlock,
} from '@/features/learn-activity';
import { stepPosition } from './path-layout';

export type PathUnlock = {
  closed: string;
  next: string | null;
  previousSteps: number;
  phase: 'fill' | 'check' | 'unlock' | 'reveal';
};

const timeline = [
  [520, 'check'],
  [970, 'unlock'],
  [1570, 'reveal'],
] as const;

export function usePathUnlock(
  subject: LearnSubject,
  path: LearnPath | undefined,
) {
  const client = useQueryClient();
  const refreshing = useIsFetching({
    queryKey: learnPathOptions(subject).queryKey,
  });
  const pending = client.getQueryData<PendingPathUnlock>(
    pathUnlockKey(subject),
  );
  const transition = pending && path && findPathUnlock(pending, path);
  const closed = transition?.closed;
  const next = transition?.next ?? null;
  const previousSteps = Math.max(0, stepPosition(pending?.previousStep));
  const [ticket, setTicket] = useState<
    (Omit<PathUnlock, 'phase'> & { subject: LearnSubject }) | null
  >(null);
  const [phase, setPhase] = useState<PathUnlock['phase']>('fill');

  // A section test can first become available in the refreshed path, after the finish receipt.
  const waitingForSuccessor = !next && refreshing > 0;
  useEffect(() => {
    if (!closed || waitingForSuccessor) return;
    const frame = window.requestAnimationFrame(() => {
      try {
        if (
          !claimPathUnlock(closed, window.sessionStorage) ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        )
          return;
      } catch {
        return;
      }
      setPhase('fill');
      setTicket({ subject, closed, next, previousSteps });
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [closed, next, previousSteps, subject, waitingForSuccessor]);

  useEffect(() => {
    if (!ticket) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stop = () => {
      setTicket(null);
    };
    const timers = timeline.map(([at, stage]) =>
      window.setTimeout(() => {
        setPhase(stage);
      }, at),
    );
    timers.push(window.setTimeout(stop, 1970));
    motion.addEventListener('change', stop);
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      motion.removeEventListener('change', stop);
    };
  }, [ticket]);
  return ticket?.subject === subject && ticket.closed === closed
    ? { ...ticket, phase }
    : null;
}
