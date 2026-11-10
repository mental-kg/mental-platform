import { createStore } from 'zustand/vanilla';
import { attemptApi, type Answer } from '@/entities/exam-attempt';
import { ApiError, errorMessage } from '@/shared/api';
import { journalRepository, type Journal } from './journal';
export type SaveStatus = 'saved' | 'saving' | 'offline' | 'error';
interface State {
  journal: Journal;
  saveStatus: SaveStatus;
  error: string | null;
  finishing: boolean;
  completed: boolean;
}
interface Dependencies {
  saveLocal: (journal: Journal) => Promise<void>;
  removeLocal: (id: string) => Promise<void>;
  saveRemote: (
    id: string,
    questionId: string,
    answer: Answer,
  ) => Promise<Answer>;
  finishRemote: typeof attemptApi.finish;
}
const defaults: Dependencies = {
  removeLocal: (id) => journalRepository.remove(id),
  saveLocal: (journal) => journalRepository.save(journal),
  saveRemote: (id, questionId, answer) =>
    attemptApi.save(id, questionId, answer),
  finishRemote: (id, key, sequences) => attemptApi.finish(id, key, sequences),
};
export function createExamController(
  initial: Journal,
  dependencies: Dependencies = defaults,
  maxCorrections?: number | null,
) {
  const store = createStore<State>(() => ({
    journal: initial,
    saveStatus: Object.keys(initial.pending).length ? 'saving' : 'saved',
    error: null,
    finishing: false,
    completed: false,
  }));
  let diskQueue: Promise<void> = Promise.resolve();
  let diskError = false;
  let syncPromise: Promise<void> | undefined;
  let finishPromise: ReturnType<typeof attemptApi.finish> | undefined;
  let disposed = false;
  let blocked = false;
  const isDisposed = () => disposed;
  const hasDiskError = () => diskError;
  async function awaitDisk() {
    let current;
    do {
      current = diskQueue;
      await current;
    } while (current !== diskQueue);
  }
  function persist() {
    const snapshot = store.getState().journal;
    diskQueue = diskQueue
      .catch(() => undefined)
      .then(() => dependencies.saveLocal(snapshot))
      .then(() => {
        diskError = false;
      })
      .catch(() => {
        diskError = true;
        store.setState({
          saveStatus: 'error',
          error:
            'Не удалось сохранить на устройстве. Не закрывайте страницу. Освободите место и повторите сохранение.',
        });
      });
    return diskQueue;
  }
  async function runSync() {
    await awaitDisk();
    if (diskError || disposed || blocked) return;
    try {
      while (!isDisposed()) {
        await awaitDisk();
        if (hasDiskError()) return;
        const entry = Object.entries(store.getState().journal.pending)[0];
        if (!entry) {
          store.setState({ saveStatus: 'saved', error: null });
          return;
        }
        if (!navigator.onLine) {
          store.setState({ saveStatus: 'offline' });
          return;
        }
        store.setState({ saveStatus: 'saving', error: null });
        const [questionId, answer] = entry;
        const acknowledged = await dependencies.saveRemote(
          initial.attemptId,
          questionId,
          answer,
        );
        if (
          acknowledged.sequence !== answer.sequence ||
          acknowledged.optionId !== answer.optionId
        )
          throw new ApiError('http', 409);
        const current = store.getState().journal;
        if (current.pending[questionId]?.sequence === answer.sequence) {
          const pending = Object.fromEntries(
            Object.entries(current.pending).filter(
              ([key]) => key !== questionId,
            ),
          );
          store.setState({ journal: { ...current, pending } });
        }
        await persist();
        if (hasDiskError()) return;
      }
    } catch (error) {
      const transient =
        error instanceof ApiError &&
        (error.kind === 'network' ||
          error.kind === 'timeout' ||
          error.status >= 500);
      blocked = !transient;
      store.setState({
        saveStatus: transient ? 'offline' : 'error',
        error: transient ? null : errorMessage(error),
      });
    }
  }
  function sync() {
    if (syncPromise) return syncPromise;
    syncPromise = runSync().finally(() => {
      syncPromise = undefined;
    });
    return syncPromise;
  }
  return {
    store,
    sync,
    choose(questionId: string, optionId: string) {
      if (
        disposed ||
        store.getState().finishing ||
        store.getState().completed ||
        blocked
      )
        return;
      const journal = store.getState().journal;
      const previous = journal.answers[questionId];
      if (previous?.optionId === optionId) return;
      if (
        maxCorrections != null &&
        (previous?.sequence ?? 0) >= maxCorrections + 1
      )
        return;
      const answer = {
        optionId,
        sequence: (journal.answers[questionId]?.sequence ?? 0) + 1,
      };
      store.setState({
        journal: {
          ...journal,
          answers: { ...journal.answers, [questionId]: answer },
          pending: { ...journal.pending, [questionId]: answer },
        },
        saveStatus: 'saving',
        error: null,
      });
      void persist().then(sync);
    },
    toggleFlag(questionId: string) {
      if (disposed || store.getState().finishing || store.getState().completed)
        return;
      store.setState(({ journal }) => ({
        journal: {
          ...journal,
          flags: {
            ...journal.flags,
            [questionId]: !journal.flags?.[questionId],
          },
        },
      }));
      void persist();
    },
    navigate(currentIndex: number) {
      if (disposed || store.getState().finishing || store.getState().completed)
        return;
      store.setState((state) => ({
        journal: { ...state.journal, currentIndex },
      }));
      void persist();
    },
    async retry() {
      blocked = false;
      await persist();
      await sync();
    },
    finish(expired = false) {
      if (finishPromise) return finishPromise;
      store.setState({ finishing: true, error: null });
      finishPromise = (async () => {
        await awaitDisk();
        await sync();
        if (
          !expired &&
          (diskError ||
            Object.keys(store.getState().journal.pending).length > 0)
        )
          throw new Error(
            'Сначала дождитесь отправки всех ответов. Сохранённая очередь останется на устройстве.',
          );
        const expectedSequences = expired
          ? {}
          : Object.fromEntries(
              Object.entries(store.getState().journal.answers).map(
                ([id, answer]) => [id, answer.sequence],
              ),
            );
        const result = await dependencies.finishRemote(
          initial.attemptId,
          store.getState().journal.finishKey,
          expectedSequences,
        );
        store.setState({ completed: true, finishing: false });
        // Completion is authoritative even if local cleanup fails.
        await dependencies
          .removeLocal(initial.attemptId)
          .catch(() => undefined);
        return result;
      })().catch((error: unknown) => {
        store.setState({
          finishing: false,
          error:
            error instanceof ApiError
              ? errorMessage(error)
              : error instanceof Error
                ? error.message
                : 'Не удалось завершить экзамен.',
        });
        finishPromise = undefined;
        throw error;
      });
      return finishPromise;
    },
    async dispose() {
      disposed = true;
      await syncPromise;
      await awaitDisk();
    },
  };
}
export type ExamController = ReturnType<typeof createExamController>;
