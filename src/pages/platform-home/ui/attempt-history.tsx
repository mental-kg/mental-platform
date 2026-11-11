import { Link } from '@tanstack/react-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import {
  accountHistoryOptions,
  type AccountAttempt,
} from '@/entities/diagnostic';
import { Button, ErrorState, LoadingState } from '@/shared/ui';

const variantName = (variant: AccountAttempt['variant']) =>
  variant === 'short'
    ? 'Короткий пробник'
    : variant === 'full'
      ? 'Полный пробник'
      : 'Пробник ОРТ';
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
export function AttemptHistory({ compact = false }: { compact?: boolean }) {
  const history = useInfiniteQuery(accountHistoryOptions());
  if (history.isPending)
    return <LoadingState text="Загружаем ваши пробники…" />;
  if (!history.data)
    return (
      <ErrorState
        title="Не удалось загрузить пробники"
        error={history.error}
        onRetry={() => void history.refetch()}
      />
    );
  const items = history.data.pages.flatMap((page) => page.items);
  return (
    <section
      className="account-history"
      aria-labelledby="account-history-title"
    >
      <div className="account-section-heading">
        <h2 id="account-history-title">
          {compact ? 'Последние пробники' : 'История пробников'}
        </h2>
        {compact && <Link to="/progress">Вся история</Link>}
      </div>
      {items.length === 0 ? (
        <div className="account-empty">
          <h3>Первый пробник ещё впереди</h3>
          <p>Пройдите короткий или полный ОРТ. Ваш результат появится здесь.</p>
          <Link className="ui-button ui-button-primary" to="/probniki">
            Выбрать пробник
          </Link>
        </div>
      ) : (
        <ul className="account-attempts">
          {(compact ? items.slice(0, 3) : items).map((item) => (
            <li key={item.id}>
              <div>
                <h3>{variantName(item.variant)}</h3>
                <p>
                  <time dateTime={item.started_at}>
                    {dateFormat.format(new Date(item.started_at))}
                  </time>{' '}
                  · {item.status === 'completed' ? 'Завершён' : 'В процессе'}
                </p>
                {item.score && (
                  <p>{item.score.points} баллов · тренировочная оценка</p>
                )}
              </div>
              <Link
                className="ui-button ui-button-outline"
                to={
                  item.status === 'completed'
                    ? '/ort/result/$attemptId'
                    : '/ort/exam/$attemptId'
                }
                params={{ attemptId: item.id }}
              >
                {item.status === 'completed'
                  ? 'Посмотреть результат'
                  : 'Продолжить'}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!compact && history.hasNextPage && (
        <Button
          variant="outline"
          loading={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          Показать ещё
        </Button>
      )}
      {history.isFetchNextPageError && (
        <p role="alert">
          Не удалось загрузить следующую страницу. Попробуйте ещё раз.
        </p>
      )}
    </section>
  );
}
