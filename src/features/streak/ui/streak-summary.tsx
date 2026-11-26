import * as Dialog from '@radix-ui/react-dialog';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui';
import { dayCount, dayUnit, useStreak } from '../model/streak';
import { useStreakReplay } from '../model/use-streak-replay';
import { FlameIcon } from './flame-icon';
import { StreakDetailModal } from './streak-detail-modal';
import { StreakSparkles } from './streak-sparkles';
import { StreakWeek } from './streak-week';
import './streak.css';

export function StreakChip() {
  const { data } = useStreak();
  const replay = useStreakReplay(
    'chip',
    data?.week.at(-1)?.date,
    data?.current,
  );
  if (!data) return null;
  return (
    <Dialog.Root>
      <Dialog.Trigger
        className="streak-theme streak-chip"
        data-lit={data.doneToday}
        data-replay={Boolean(replay)}
        aria-label={`Серия занятий: ${dayCount(data.current)}`}
      >
        <span className="streak-flame-wrap">
          <FlameIcon lit={data.doneToday} size={20} />
          {replay && <StreakSparkles />}
        </span>
        <span aria-hidden="true">{data.current}</span>
      </Dialog.Trigger>
      <StreakDetailModal data={data} />
    </Dialog.Root>
  );
}

export function StreakCard() {
  const { data, pending, retry } = useStreak();
  const replay = useStreakReplay(
    'card',
    data?.week.at(-1)?.date,
    data?.current,
  );
  return (
    <Dialog.Root>
      <section
        className="streak-theme streak-card"
        id="home-streak"
        aria-labelledby="home-streak-title"
        data-lit={data?.doneToday ?? false}
        data-replay={Boolean(replay)}
      >
        <div className="streak-card__heading">
          <h2 id="home-streak-title">Серия занятий</h2>
          <span className="streak-flame-wrap">
            <FlameIcon lit={data?.doneToday ?? false} size={48} />
            {replay && <StreakSparkles />}
          </span>
        </div>
        {data ? (
          <>
            <p className="streak-card__count">
              <strong className="streak-card__number">
                {replay && (
                  <span className="streak-roll-old" aria-hidden="true">
                    {replay.before}
                  </span>
                )}
                <span className={replay ? 'streak-roll-new' : undefined}>
                  {data.current}
                </span>
              </strong>{' '}
              {dayUnit(data.current)} подряд
            </p>
            <StreakWeek days={data.week} celebrating={Boolean(replay)} />
            <p className="streak-card__hint">
              {data.doneToday
                ? 'Возвращайся завтра, чтобы продолжить серию.'
                : data.current
                  ? 'Пройди урок сегодня, чтобы сохранить серию.'
                  : 'Пройди урок сегодня, чтобы начать серию.'}
            </p>
            <Dialog.Trigger
              className="streak-card__open"
              aria-label="Открыть серию занятий"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </Dialog.Trigger>
            <StreakDetailModal data={data} />
          </>
        ) : pending ? (
          <p className="streak-card__hint" role="status">
            Загружаем серию…
          </p>
        ) : (
          <div className="streak-card__hint">
            <p role="alert">Не удалось загрузить серию.</p>
            <Button variant="outline" onClick={retry}>
              Повторить
            </Button>
          </div>
        )}
      </section>
    </Dialog.Root>
  );
}
