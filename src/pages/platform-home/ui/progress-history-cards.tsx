import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, CalendarDays, ClipboardList, X } from 'lucide-react';
import {
  learningHistoryOptions,
  progressHistoryOptions,
  type ProgressSession,
} from '@/entities/learning';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import {
  dayInBishkek,
  progressDate,
  progressSections,
  scoreLabel,
  type ProgressMock,
} from '../model/progress-view';
import { ProgressScoreChart } from './progress-charts';
import { scoreDifference } from '../model/score-series';

export function ProgressMocksCard({
  mocks,
  target,
  loading,
  error,
  retry,
}: {
  mocks: ProgressMock[];
  target: number | null;
  loading?: boolean | undefined;
  error?: unknown;
  retry?: (() => void) | undefined;
}) {
  const [all, setAll] = useState(false);
  const points = [...mocks].reverse().map((attempt) => ({
    id: attempt.id,
    at: attempt.date + 'T00:00:00+06:00',
    score: attempt.score,
    variant: attempt.kind,
  }));
  const delta = scoreDifference(points);
  const last = points.at(-1);
  return (
    <section
      className="progress-card progress-mocks"
      id="attempt-history"
      aria-labelledby="progress-mocks-title"
    >
      <header className="progress-card__heading">
        <h2 id="progress-mocks-title">Динамика пробников</h2>
        <Link className="progress-link" to="/probniki">
          Выбрать пробник <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </header>
      {loading ? (
        <LoadingState text="Загружаем пробники…" />
      ) : error && retry ? (
        <ErrorState
          title="Не удалось загрузить пробники"
          error={error}
          onRetry={retry}
        />
      ) : !last ? (
        <div className="progress-card-empty">
          <ClipboardList size={24} aria-hidden="true" />
          <div>
            <strong>Первый пробник ещё впереди</strong>
            <p>
              Пройди короткий или полный пробник, чтобы увидеть динамику баллов.
            </p>
          </div>
        </div>
      ) : (
        <>
          <p className="progress-mocks__summary">
            <strong>{scoreLabel(last.score)}</strong>
            {delta !== null && (
              <span>
                {delta > 0 ? '+' : ''}
                {delta} с прошлого пробника
              </span>
            )}
          </p>
          <ProgressScoreChart points={points} target={target ?? undefined} />
          <div
            className="progress-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Результаты пробников"
          >
            <table className="progress-table progress-mocks-table">
              <thead>
                <tr>
                  <th scope="col">Пробник</th>
                  <th scope="col">Балл</th>
                  {Object.entries(progressSections).map(([key, label]) => (
                    <th key={key} scope="col">
                      {label}
                    </th>
                  ))}
                  <th scope="col">
                    <span className="sr-only">Результат</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(all ? mocks : mocks.slice(0, 5)).map((attempt) => (
                  <tr key={attempt.id}>
                    <th scope="row">
                      {attempt.kind === 'full'
                        ? 'Полный'
                        : attempt.kind === 'short'
                          ? 'Короткий'
                          : 'Пробник'}{' '}
                      <time dateTime={attempt.date}>
                        {progressDate(attempt.date)}
                      </time>
                    </th>
                    <td className="progress-mocks-score">
                      {scoreLabel(attempt.score)}
                    </td>
                    {Object.keys(progressSections).map((key) => {
                      const score = Object.entries(attempt.sections).find(
                        ([section]) => key === section,
                      )?.[1];
                      return (
                        <td key={key}>
                          {score?.questions
                            ? String(score.correct) +
                              '/' +
                              String(score.questions)
                            : '—'}
                        </td>
                      );
                    })}
                    <td>
                      <Link
                        to="/ort/result/$attemptId"
                        params={{ attemptId: attempt.id }}
                        className="progress-link"
                        aria-label={
                          'Открыть результат · ' + progressDate(attempt.date)
                        }
                      >
                        Результат
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {mocks.length > 5 && (
            <Button
              variant="ghost"
              onClick={() => {
                setAll(!all);
              }}
              aria-expanded={all}
            >
              {all ? 'Свернуть результаты' : 'Показать все результаты'}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function SessionList({ items }: { items: ProgressSession[] }) {
  return (
    <ul className="progress-session-list">
      {items.map((item) => (
        <li key={item.id}>
          <span className="progress-session-list__icon">
            <CalendarDays size={17} aria-hidden="true" />
          </span>
          <div>
            <strong>{item.title}</strong>
            <span>
              <time dateTime={item.date}>{progressDate(item.date)}</time> ·{' '}
              {item.minutes} мин
            </span>
          </div>
          {item.total > 0 && (
            <span className="progress-session-list__score">
              {item.correct} из {item.total} верно
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ProgressSessionsCard({
  recent,
  legacy,
}: {
  recent: ProgressSession[];
  legacy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = useInfiniteQuery({
    ...progressHistoryOptions(),
    enabled: open && !legacy,
  });
  const previous = useInfiniteQuery({
    ...learningHistoryOptions(),
    enabled: legacy,
  });
  const earlier =
    previous.data?.pages.flatMap((page) =>
      page.items.map((item): ProgressSession => ({
        id: item.id,
        title: item.title,
        date: dayInBishkek(item.completedAt),
        minutes: item.minutes,
        correct: item.correct,
        total: item.total,
      })),
    ) ?? [];
  const result = legacy ? previous : current;
  const preview = legacy ? earlier.slice(0, 5) : recent;
  const items = legacy
    ? earlier
    : (current.data?.pages.flatMap((page) => page.items) ?? []);
  return (
    <section
      className="progress-card progress-sessions"
      aria-labelledby="progress-sessions-title"
    >
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <header className="progress-card__heading">
          <h2 id="progress-sessions-title">Последние занятия</h2>
          {preview.length > 0 && (
            <Dialog.Trigger className="progress-link">
              Вся история <ArrowUpRight size={16} aria-hidden="true" />
            </Dialog.Trigger>
          )}
        </header>
        {preview.length > 0 ? (
          <SessionList items={preview} />
        ) : legacy && previous.isPending ? (
          <LoadingState text="Загружаем занятия…" />
        ) : legacy && previous.isError ? (
          <ErrorState
            title="Не удалось загрузить историю занятий"
            error={previous.error}
            onRetry={() => void previous.refetch()}
          />
        ) : (
          <p className="progress-empty-line">Завершённых занятий пока нет.</p>
        )}
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay progress-dialog-overlay" />
          <Dialog.Content className="dialog-content progress-dialog progress-history-dialog">
            <div className="progress-dialog__heading">
              <Dialog.Title>История занятий</Dialog.Title>
              <Dialog.Close
                className="material-action"
                aria-label="Закрыть историю"
              >
                <X size={20} aria-hidden="true" />
              </Dialog.Close>
            </div>
            <Dialog.Description>
              Завершённые занятия и ответы по каждому из них.
            </Dialog.Description>
            {items.length > 0 && <SessionList items={items} />}
            {result.isPending && (
              <LoadingState text="Загружаем историю занятий…" />
            )}
            {result.isError && !result.isFetchNextPageError && (
              <ErrorState
                title="Не удалось загрузить историю"
                error={result.error}
                onRetry={() => void result.refetch()}
              />
            )}
            {result.hasNextPage && (
              <Button
                variant="outline"
                loading={result.isFetchingNextPage}
                onClick={() => void result.fetchNextPage()}
              >
                {result.isFetchNextPageError
                  ? 'Повторить загрузку'
                  : 'Показать ещё занятия'}
              </Button>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
