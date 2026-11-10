import {
  LocalExamRepository,
  LocalAttemptRepository,
  attemptKey,
} from '../data/repositories';
import { useEffect, useRef, useState } from 'react';
import {
  newAttempt,
  reconcile,
  updateAttempt,
  type Action,
  type Attempt,
  type ExamDefinition,
  type ExamProfile,
} from './exam';
const examRepository = new LocalExamRepository();
const attemptRepository = new LocalAttemptRepository();
export function useLocalOrt() {
  const [exam, setExam] = useState<ExamDefinition | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const current = useRef<Attempt | null>(null);
  const [error, setError] = useState('');
  const [corrupt, setCorrupt] = useState(false);
  const [writable, setWritable] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let disposed = false;
    void examRepository
      .load()
      .then((data) => {
        if (!disposed) setExam(data);
      })
      .catch(() => {
        if (!disposed)
          setError('Не удалось загрузить банк заданий. Обновите страницу.');
      });
    return () => {
      disposed = true;
    };
  }, []);
  useEffect(() => {
    if (!exam) return;
    let disposed = false;
    let owner = false;
    let release: (() => void) | undefined;
    const controller = new AbortController();
    const hydrate = () => {
      try {
        const a = attemptRepository.load(exam);
        current.current = a;
        setAttempt(a);
        setCorrupt(false);
        setStorageError(attemptRepository.unavailable);
      } catch {
        setCorrupt(true);
      }
    };
    hydrate();
    const onStorage = (e: StorageEvent) => {
      if (e.key === attemptKey) hydrate();
    };
    window.addEventListener('storage', onStorage);
    if ('locks' in navigator)
      void navigator.locks
        .request(
          'mental-academy:main-ort:writer',
          { signal: controller.signal },
          async () => {
            if (disposed) return;
            owner = true;
            hydrate();
            setWritable(true);
            await new Promise<void>((resolve) => {
              release = resolve;
            });
          },
        )
        .catch(() => {
          /* Aborted when leaving the screen. */
        });
    else
      queueMicrotask(() => {
        if (!disposed)
          setError(
            'Для сохранения попытки нужен браузер с поддержкой Web Locks. Откройте пробник в современном браузере.',
          );
      });
    const tick = () => {
      const time = Date.now();
      if (current.current?.status === 'in_progress') setNow(time);
      if (owner && current.current) {
        const next = reconcile(exam, current.current, time);
        if (next !== current.current) {
          current.current = next;
          setAttempt(next);
          setStorageError(!attemptRepository.save(next));
        }
      }
    };
    const interval = window.setInterval(tick, 250);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      disposed = true;
      owner = false;
      controller.abort();
      release?.();
      window.clearInterval(interval);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [exam]);
  const commit = (next: Attempt) => {
    current.current = next;
    setAttempt(next);
    setStorageError(!attemptRepository.save(next));
    setCorrupt(false);
  };
  const start = (profile?: ExamProfile) => {
    if (!exam || !writable) return null;
    if (corrupt) attemptRepository.archiveCorrupt();
    const a = newAttempt(exam, Date.now(), profile);
    commit(a);
    return a;
  };
  const dispatch = (action: Action) => {
    if (exam && current.current && writable && !corrupt)
      commit(updateAttempt(exam, current.current, action, Date.now()));
  };
  return {
    exam,
    attempt,
    error,
    corrupt,
    writable,
    storageError,
    now,
    start,
    dispatch,
  };
}
