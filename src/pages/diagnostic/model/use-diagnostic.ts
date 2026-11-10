import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { diagnosticApi, diagnosticError } from '@/entities/diagnostic';
import {
  createDiagnosticController,
  type DiagnosticController,
} from './controller';
import { journalRepository, reconcileJournal } from './journal';

export function useDiagnostic(id: string) {
  const client = useQueryClient();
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
      } catch (error) {
        if (!isCancelled())
          controller?.store.setState({ error: diagnosticError(error) });
      } finally {
        refreshing = false;
      }
    };
    const onOnline = () => {
      void refresh();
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
    const run = async () => {
      if (!('locks' in navigator))
        throw new Error(
          'Для прохождения нужен браузер с поддержкой Web Locks. Обновите браузер.',
        );
      await navigator.locks.request(
        `mental-diagnostic-${id}`,
        { signal: lockCancellation.signal },
        async () => {
          clearTimeout(timer);
          if (isCancelled()) return;
          const snapshot = await diagnosticApi.snapshot(
            id,
            cancellation.signal,
          );
          const local = await journalRepository.load(id);
          if (isCancelled()) return;
          const journal = reconcileJournal(snapshot, local);
          await journalRepository.save(journal);
          if (isCancelled()) return;
          controller = createDiagnosticController(journal);
          publish(snapshot);
          setState({ controller });
          window.addEventListener('online', onOnline);
          window.addEventListener('focus', onOnline);
          window.addEventListener('beforeunload', beforeUnload);
          interval = setInterval(onOnline, 15_000);
          void controller.sync();
          await new Promise<void>((resolve) => {
            release = resolve;
            if (isCancelled()) resolve();
          });
        },
      );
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
  }, [client, id]);
  return state;
}
