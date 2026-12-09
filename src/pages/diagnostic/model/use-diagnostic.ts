import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { diagnosticApi, diagnosticError } from '@/entities/diagnostic';
import {
  createDiagnosticController,
  type DiagnosticController,
} from './controller';
import { journalRepository, reconcileJournal } from './journal';
import { rememberExamStreak } from './streak-receipt';

export function useDiagnostic(id: string) {
  const client = useQueryClient();
  const [recovery, setRecovery] = useState(0);
  const [state, setState] = useState<{
    controller?: DiagnosticController;
    error?: string;
  }>({});
  useEffect(() => {
    const cancellation = new AbortController();
    const isCancelled = () => cancellation.signal.aborted;
    const lockCancellation = new AbortController();
    let release: (() => void) | undefined;
    let controller: DiagnosticController | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let refreshing = false;
    const publish = (
      snapshot: Awaited<ReturnType<typeof diagnosticApi.snapshot>>,
    ) => {
      if (snapshot.status === 'completed' && snapshot.streak)
        rememberExamStreak(client, id, snapshot.streak, snapshot.server_now);
      client.setQueryData(['diagnostic', id, 'snapshot'], {
        snapshot,
        receivedAt: performance.now(),
      });
    };
    const refresh = async () => {
      if (refreshing || isCancelled()) return;
      refreshing = true;
      try {
        await controller?.sync();
        const snapshot = await controller?.refresh();
        if (snapshot && !isCancelled()) publish(snapshot);
        const operation = controller?.store.getState().journal.operation;
        if (operation && snapshot?.status === 'in_progress') {
          await controller?.complete(operation.sectionId ?? undefined);
          const completed = await controller?.refresh();
          if (completed && !isCancelled()) publish(completed);
        }
      } catch (error) {
        if (!isCancelled())
          controller?.store.setState({ error: diagnosticError(error) });
      } finally {
        refreshing = false;
      }
    };
    const onOnline = () => {
      if (controller) void refresh();
      else if (navigator.onLine) setRecovery((value) => value + 1);
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (
        controller &&
        (controller.store.getState().journal.pending.length ||
          controller.store.getState().status !== 'saved')
      )
        event.preventDefault();
    };
    const timer = setTimeout(() => {
      lockCancellation.abort();
    }, 1200);
    window.addEventListener('online', onOnline);
    const run = async () => {
      // Old browsers (Safari < 15.4, TV, old Opera) have no Web Locks: the
      // exam still opens there, only the "one tab at a time" guard is lost.
      const locks = (navigator as { locks?: LockManager }).locks;
      const withLock = (work: () => Promise<void>) =>
        locks
          ? locks.request(
              `mental-diagnostic-${id}`,
              { signal: lockCancellation.signal },
              work,
            )
          : (clearTimeout(timer), work());
      await withLock(async () => {
        clearTimeout(timer);
        if (isCancelled()) return;
        const snapshot = await diagnosticApi.snapshot(id, cancellation.signal);
        const local = await journalRepository.load(id);
        if (isCancelled()) return;
        const journal = reconcileJournal(snapshot, local);
        await journalRepository.save(journal);
        if (isCancelled()) return;
        controller = createDiagnosticController(
          journal,
          undefined,
          (change, serverNow) => {
            if (!isCancelled())
              rememberExamStreak(client, id, change, serverNow);
          },
        );
        publish(snapshot);
        setState({ controller });
        window.addEventListener('focus', onOnline);
        window.addEventListener('beforeunload', beforeUnload);
        interval = setInterval(onOnline, 15_000);
        if (journal.operation) void refresh();
        else void controller.sync();
        await new Promise<void>((resolve) => {
          release = resolve;
          if (isCancelled()) resolve();
        });
      });
    };
    void run().catch((error: unknown) => {
      if (!isCancelled())
        setState({
          error: lockCancellation.signal.aborted
            ? 'Пробник уже открыт в другой вкладке. Закройте её и обновите страницу.'
            : diagnosticError(error),
        });
    });
    return () => {
      cancellation.abort();
      lockCancellation.abort();
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onOnline);
      window.removeEventListener('beforeunload', beforeUnload);
      if (controller)
        void controller.dispose().finally(() => {
          release?.();
        });
      else release?.();
    };
  }, [client, id, recovery]);
  return {
    ...state,
    retry: () => {
      setState({});
      setRecovery((value) => value + 1);
    },
  };
}
