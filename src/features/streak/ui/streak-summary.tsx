import { useId } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui';
import { dayCount, streakStatus, useStreak } from '../model/streak';
import { useStreakReplay } from '../model/use-streak-replay';
import { StreakEmblem, StreakFlame } from './flame-icon';
import { StreakCount } from './streak-count';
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
        className="streak-chip"
        data-lit={data.doneToday}
        data-replay={Boolean(replay)}
        aria-label={`Серия занятий: ${dayCount(data.current)}`}
      >
        <span className="streak-flame-wrap">
          <StreakFlame lit={data.doneToday} />
          {replay && <StreakSparkles />}
        </span>
        <span aria-hidden="true">{data.current}</span>
      </Dialog.Trigger>
      <StreakDetailModal data={data} />
    </Dialog.Root>
  );
}

export function StreakCard({ showWeek = true }: { showWeek?: boolean }) {
  const { data, pending, retry } = useStreak();
  const heading = useId();
  const replay = useStreakReplay(
    'card',
    data?.week.at(-1)?.date,
    data?.current,
  );
  return (
    <Dialog.Root>
      <section
        className="streak-card"
        aria-labelledby={heading}
        data-lit={data?.doneToday ?? false}
        data-replay={Boolean(replay)}
      >
        <div className="streak-card__heading">
          <h2 id={heading}>Серия занятий</h2>
          {data && (
            <Dialog.Trigger
              className="material-action streak-card__open"
              aria-label="Открыть календарь серии"
            >
              <ChevronRight size={19} aria-hidden="true" />
            </Dialog.Trigger>
          )}
        </div>
        {data ? (
          <>
            <div className="streak-card__summary">
              <StreakCount value={data.current} previous={replay?.before} />
              <StreakEmblem lit={data.doneToday}>
                {replay && <StreakSparkles />}
              </StreakEmblem>
            </div>
            {showWeek && (
              <StreakWeek days={data.week} celebrating={Boolean(replay)} />
            )}
            <p className="streak-card__hint">{streakStatus(data)}</p>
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
