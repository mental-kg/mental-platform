import { useEffect, useState } from 'react';
import { mathAttemptApi, type Attempt } from '@/entities/exam-attempt';
import { createExamController, type ExamController } from './controller';
import { journalRepository, reconcile } from './journal';
type EngineState =
  | { kind: 'loading' }
  | { kind: 'ready'; controller: ExamController }
  | { kind: 'error'; message: string };
export function useExamController(attempt: Attempt) {
  const [state, setState] = useState<EngineState>({ kind: 'loading' });
  useEffect(() => {
    const cancellation = new AbortController();
    const lockRequest = new AbortController();
    let lockTimer: ReturnType<typeof setTimeout> | undefined;
    const isCancelled = () => cancellation.signal.aborted;
    let controller: ExamController | undefined;
    let release: (() => void) | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    const online = () => {
      void controller?.sync();
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (
        controller &&
        (Object.keys(controller.store.getState().journal.pending).length > 0 ||
          controller.store.getState().saveStatus !== 'saved')
      )
        event.preventDefault();
    };
    const work = async () => {
      if (!Reflect.has(navigator, 'locks'))
        throw new Error(
          'Для надёжного сохранения нужен современный браузер с поддержкой Web Locks. Обновите браузер.',
        );
      lockTimer = setTimeout(() => {
        lockRequest.abort();
      }, 1000);
      await navigator.locks.request(
        `mental-exam-${attempt.id}`,
        { signal: lockRequest.signal },
        async () => {
          clearTimeout(lockTimer);
          if (isCancelled()) return;
          const local = await journalRepository.load(attempt.id);
          if (isCancelled()) return;
          const journal = reconcile(attempt, local);
          await journalRepository.save(journal);
          if (isCancelled()) return;
          controller = attempt.questionSetVersion
            ? createExamController(
                journal,
                {
                  saveLocal: (value) => journalRepository.save(value),
                  removeLocal: (id) => journalRepository.remove(id),
                  saveRemote: (id, questionId, answer) =>
                    mathAttemptApi.save(id, questionId, answer),
                  finishRemote: (id, key, sequences) =>
                    mathAttemptApi.finish(id, key, sequences),
                },
                attempt.maxCorrectionsPerQuestion,
              )
            : createExamController(journal);
          await controller.sync();
          if (isCancelled()) {
            await controller.dispose();
            return;
          }
          setState({ kind: 'ready', controller });
          interval = setInterval(online, 10000);
          window.addEventListener('online', online);
          window.addEventListener('beforeunload', beforeUnload);
          void controller.sync();
          await new Promise<void>((resolve) => {
            release = resolve;
            if (isCancelled()) resolve();
          });
        },
      );
    };
    void work().catch((error: unknown) => {
      if (!isCancelled())
        setState({
          kind: 'error',
          message: lockRequest.signal.aborted
            ? 'Попытка уже открыта в другой вкладке. Закройте её и обновите эту страницу.'
            : error instanceof Error
              ? error.message
              : 'Не удалось восстановить попытку.',
        });
    });
    return () => {
      cancellation.abort();
      lockRequest.abort();
      clearTimeout(lockTimer);
      if (controller)
        void controller.dispose().finally(() => {
          release?.();
        });
      else release?.();
      clearInterval(interval);
      window.removeEventListener('online', online);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [attempt]);
  return state;
}
