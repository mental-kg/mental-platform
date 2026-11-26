import { createStore } from 'zustand/vanilla';
import {
  diagnosticApi,
  diagnosticError,
  type DiagnosticAnswer,
  type DiagnosticSnapshot,
} from '@/entities/diagnostic';
import { ApiError, errorMessage } from '@/shared/api';
import type { StreakChange } from '@/shared/lib/streak-change';
import {
  journalRepository,
  reconcileJournal,
  type DiagnosticJournal,
} from './journal';

type Status = 'saved' | 'saving' | 'offline' | 'error';
class DiagnosticOperationError extends Error {}
type State = {
  journal: DiagnosticJournal;
  status: Status;
  error: string | null;
  busy: boolean;
};
type Dependencies = {
  saveLocal: typeof journalRepository.save;
  saveRemote: typeof diagnosticApi.saveAnswer;
  readRemote: typeof diagnosticApi.snapshot;
  finishRemote: typeof diagnosticApi.finish;
  completeRemote: (
    ...args: Parameters<typeof diagnosticApi.completeSection>
  ) => Promise<{ streak?: StreakChange | null | undefined }>;
  online: () => boolean;
};
const defaults: Dependencies = {
  saveLocal: journalRepository.save,
  saveRemote: (id, question, answer, signal) =>
    diagnosticApi.saveAnswer(id, question, answer, signal),
  readRemote: diagnosticApi.snapshot,
  finishRemote: diagnosticApi.finish,
  completeRemote: diagnosticApi.completeSection,
  online: () => navigator.onLine,
};

export function createDiagnosticController(
  initial: DiagnosticJournal,
  dependencies: Dependencies = defaults,
  onStreak?: (change: StreakChange, serverNow: string) => void,
) {
  const store = createStore<State>(() => ({
    journal: initial,
    status: initial.pending.length ? 'saving' : 'saved',
    error: null,
    busy: false,
  }));
  const cancellation = new AbortController();
  let disk: Promise<void> = Promise.resolve();
  let diskFailed = false;
  const hasDiskFailed = () => diskFailed;
  const isCancelled = () => cancellation.signal.aborted;
  let syncing: Promise<void> | undefined;
  let completing: Promise<void> | undefined;
  let blocked = false;
  let closed = false;
  let reconciling = false;
  let refreshing: Promise<DiagnosticSnapshot | undefined> | undefined;
  const persist = () => {
    const value = store.getState().journal;
    disk = disk
      .catch(() => undefined)
      .then(() => dependencies.saveLocal(value))
      .then(() => {
        diskFailed = false;
      })
      .catch(() => {
        diskFailed = true;
        store.setState({
          status: 'error',
          error:
            'Ответ не сохранён на устройстве. Не закрывайте страницу. Освободите место и повторите сохранение.',
        });
      });
    return disk;
  };
  const awaitDisk = async () => {
    let current;
    do {
      current = disk;
      await current;
    } while (current !== disk);
  };
  function sync() {
    if (reconciling) return Promise.resolve();
    if (syncing) return syncing;
    syncing = (async () => {
      await awaitDisk();
      if (blocked || closed || hasDiskFailed() || isCancelled()) return;
      try {
        while (!isCancelled()) {
          await awaitDisk();
          if (hasDiskFailed()) return;
          const item = store.getState().journal.pending[0];
          if (!item) {
            store.setState({ status: 'saved', error: null });
            return;
          }
          if (!dependencies.online()) {
            store.setState({ status: 'offline' });
            return;
          }
          store.setState({ status: 'saving' });
          const ack = await dependencies.saveRemote(
            initial.attemptId,
            item.questionId,
            item.answer,
            cancellation.signal,
          );
          if (
            ack.sequence !== item.answer.sequence ||
            ack.option_id !== item.answer.option_id
          )
            throw new ApiError('invalid');
          // Remove only the acknowledged version. Later choices remain queued.
          store.setState(({ journal }) => ({
            journal: {
              ...journal,
              pending: journal.pending.filter(
                (entry) =>
                  !(
                    entry.questionId === item.questionId &&
                    entry.answer.sequence === ack.sequence
                  ),
              ),
            },
          }));
          await persist();
        }
      } catch (error) {
        if (isCancelled()) return;
        const transient =
          error instanceof ApiError &&
          (error.kind === 'network' ||
            error.kind === 'timeout' ||
            error.status >= 500 ||
            error.status === 429);
        blocked = !transient;
        store.setState({
          status: transient ? 'offline' : 'error',
          error: diagnosticError(error),
        });
      }
    })().finally(() => {
      syncing = undefined;
    });
    return syncing;
  }
  function refresh() {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      await syncing;
      await awaitDisk();
      if (hasDiskFailed()) return;
      reconciling = true;
      try {
        const snapshot = await dependencies.readRemote(
          initial.attemptId,
          cancellation.signal,
        );
        const journal = reconcileJournal(snapshot, store.getState().journal);
        closed = snapshot.status !== 'in_progress';
        blocked = false;
        store.setState({
          journal,
          status: journal.pending.length ? 'saving' : 'saved',
          error: null,
        });
        await persist();
        return snapshot;
      } finally {
        reconciling = false;
      }
    })().finally(() => {
      refreshing = undefined;
    });
    return refreshing;
  }
  return {
    store,
    sync,
    choose(
      sectionId: string,
      questionId: string,
      optionId: DiagnosticAnswer['option_id'],
    ) {
      if (
        blocked ||
        closed ||
        cancellation.signal.aborted ||
        store.getState().busy ||
        store.getState().journal.operation
      )
        return;
      const journal = store.getState().journal;
      if (journal.answers[questionId]?.option_id === optionId) return;
      const answer = {
        option_id: optionId,
        sequence: (journal.answers[questionId]?.sequence ?? 0) + 1,
      };
      store.setState({
        journal: {
          ...journal,
          answers: { ...journal.answers, [questionId]: answer },
          pending: [...journal.pending, { questionId, sectionId, answer }],
        },
        status: 'saving',
        error: null,
      });
      void persist().then(sync);
    },
    navigate(questionId: string) {
      store.setState(({ journal }) => ({
        journal: { ...journal, questionId },
      }));
      void persist();
    },
    async refresh() {
      return refresh();
    },
    async retry() {
      await persist();
      const snapshot = await refresh();
      await sync();
      return snapshot;
    },
    complete(sectionId?: string, questionIds?: string[]) {
      if (completing) return completing;
      store.setState({ busy: true, error: null });
      completing = (async () => {
        await awaitDisk();
        if (hasDiskFailed())
          throw new DiagnosticOperationError(
            'Не удалось сохранить ответы на устройстве. Повторите сохранение.',
          );
        const journal = store.getState().journal;
        const versions = Object.fromEntries(
          Object.entries(journal.answers)
            .filter(([id]) => !sectionId || questionIds?.includes(id))
            .map(([id, answer]) => [id, answer.sequence]),
        );
        const operation = journal.operation ?? {
          sectionId: sectionId ?? null,
          key: sectionId
            ? (journal.sectionKeys[sectionId] ?? crypto.randomUUID())
            : journal.finishKey,
          versions,
        };
        store.setState({ journal: { ...journal, operation } });
        await persist();
        if (hasDiskFailed())
          throw new DiagnosticOperationError(
            'Не удалось сохранить операцию. Повторите сохранение.',
          );
        await sync();
        await awaitDisk();
        if (hasDiskFailed() || store.getState().journal.pending.length)
          throw new DiagnosticOperationError(
            'Завершение ожидает подключения. Не закрывайте страницу: отправим ответы и завершим после восстановления связи.',
          );
        const receipt = operation.sectionId
          ? await dependencies.completeRemote(
              initial.attemptId,
              operation.sectionId,
              operation.key,
              operation.versions,
              cancellation.signal,
            )
          : await dependencies.finishRemote(
              initial.attemptId,
              operation.key,
              operation.versions,
              cancellation.signal,
            );
        if (!operation.sectionId) closed = true;
        // Keep an ambiguous operation durable until a server snapshot confirms the transition.
        const snapshot = await refresh();
        if (snapshot && store.getState().journal.operation)
          throw new DiagnosticOperationError(
            'Переход ещё не подтверждён. Повторите действие.',
          );
        if (
          snapshot?.status === 'completed' &&
          receipt.streak &&
          !hasDiskFailed()
        )
          onStreak?.(receipt.streak, snapshot.server_now);
      })()
        .catch(async (error: unknown) => {
          if (
            error instanceof ApiError &&
            error.status >= 400 &&
            error.status < 500 &&
            error.status !== 408 &&
            error.status !== 429
          ) {
            // A definitive rejection permits reconciliation and a new request body/key.
            store.setState(({ journal }) => ({
              journal: {
                ...journal,
                operation: null,
                finishKey: crypto.randomUUID(),
                sectionKeys: {},
              },
            }));
            await persist();
          }
          store.setState({
            error:
              error instanceof DiagnosticOperationError
                ? error.message
                : error instanceof ApiError
                  ? diagnosticError(error)
                  : errorMessage(error),
          });
          throw error;
        })
        .finally(() => {
          store.setState({ busy: false });
          completing = undefined;
        });
      return completing;
    },
    async dispose() {
      cancellation.abort();
      await Promise.allSettled([syncing, refreshing, completing]);
      await awaitDisk();
    },
  };
}
export type DiagnosticController = ReturnType<
  typeof createDiagnosticController
>;
