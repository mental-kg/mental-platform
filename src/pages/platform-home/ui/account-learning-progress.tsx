import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  learningHistoryOptions,
  learningProgressOptions,
} from '@/entities/learning';
import { useStreak } from '@/features/streak';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import './account-learning-progress.css';

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const completedDateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Bishkek',
});
function dateLabel(date: string) {
  return dateFormat.format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

export function AccountLearningProgress() {
  const progress = useQuery(learningProgressOptions());
  const history = useInfiniteQuery(learningHistoryOptions());
  const streak = useStreak();
  if (progress.isPending)
    return <LoadingState text="Загружаем учебный прогресс…" />;
  if (!progress.data)
    return (
      <ErrorState
        title="Не удалось загрузить учебный прогресс"
        error={progress.error}
        onRetry={() => void progress.refetch()}
      />
    );
  const data = progress.data;
  // Серия считается на сервере с учётом заморозки — та же, что в шапке.
  const days = streak.data?.current ?? data.streak.current;
  const activeToday = streak.data?.doneToday ?? data.streak.activeToday;
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="account-learning-progress">
      <section aria-labelledby="learning-summary-title">
        <h2 id="learning-summary-title">Учебная сводка</h2>
        <div className="account-learning-progress__cards">
          <article>
            <span>Серия занятий</span>
            <strong>{days} дн.</strong>
            <p>
              {activeToday
                ? 'Сегодня уже занимались'
                : 'Сегодня ещё можно продолжить серию'}
            </p>
          </article>
          <article>
            <span>Сегодня</span>
            <strong>{data.todayMinutes} мин</strong>
            <p>
              Цель: {data.dailyMinutes} мин в день
              {data.goalsSet ? '' : ' · по умолчанию'}
            </p>
            <progress
              value={Math.min(data.todayMinutes, data.dailyMinutes)}
              max={data.dailyMinutes}
              aria-label="Минуты занятий сегодня"
            />
          </article>
          <article>
            <span>Точность</span>
            <strong>
              {data.accuracy.percent === null
                ? '—'
                : `${String(data.accuracy.percent)}%`}
            </strong>
            <p>
              {data.accuracy.total === 0
                ? 'Пока нет ответов'
                : `${String(data.accuracy.correct)} из ${String(data.accuracy.total)} верно`}
            </p>
          </article>
        </div>
      </section>
      <section aria-labelledby="learning-week-title">
        <h2 id="learning-week-title">Последние 7 дней</h2>
        <ul className="account-learning-progress__week">
          {data.activity.map((day) => (
            <li key={day.date}>
              <span>{dateLabel(day.date)}</span>
              <strong>{day.minutes} мин</strong>
              <small>
                {day.activities} занятий
                {day.goalReached ? ' · цель достигнута' : ''}
              </small>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="learning-history-title">
        <h2 id="learning-history-title">История занятий</h2>
        {history.isPending && (
          <LoadingState text="Загружаем историю занятий…" />
        )}
        {history.isError && (
          <ErrorState
            title="Не удалось загрузить историю занятий"
            error={history.error}
            onRetry={() => void history.refetch()}
          />
        )}
        {history.data && items.length === 0 && (
          <p className="account-learning-progress__empty">
            Завершённых занятий пока нет.
          </p>
        )}
        {items.length > 0 && (
          <ul className="account-learning-progress__history">
            {items.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <span>
                    {completedDateFormat.format(new Date(item.completedAt))} ·{' '}
                    {item.minutes} мин
                  </span>
                </div>
                <span>
                  {item.correct} из {item.total} верно
                </span>
              </li>
            ))}
          </ul>
        )}
        {history.hasNextPage && (
          <Button
            variant="outline"
            loading={history.isFetchingNextPage}
            onClick={() => {
              void history.fetchNextPage();
            }}
          >
            Показать ещё занятия
          </Button>
        )}
      </section>
    </div>
  );
}
