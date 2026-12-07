import { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import type { StreakChange } from '@/shared/lib/streak-change';
import { Button } from '@/shared/ui';
import { milestones } from '../model/streak';
import { StreakEmblem } from './flame-icon';
import { StreakCount } from './streak-count';
import { StreakSparkles } from './streak-sparkles';
import './streak.css';

export function StreakSuccessHero({
  days,
  previous,
}: {
  days: number;
  previous?: number | undefined;
}) {
  return (
    <div className="streak-success">
      <StreakEmblem lit large>
        <StreakSparkles />
      </StreakEmblem>
      <StreakCount value={days} previous={previous} />
    </div>
  );
}

export function StreakCelebration({
  change,
  onContinue,
}: {
  change: StreakChange;
  onContinue: () => void;
}) {
  const next = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const milestone = milestones.includes(change.after);

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay streak-overlay" />
        <Dialog.Content
          className="dialog-content streak-celebration"
          onEscapeKeyDown={(event) => {
            event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            event.preventDefault();
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (document.activeElement instanceof HTMLElement)
              opener.current = document.activeElement;
            next.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
          }}
        >
          <Dialog.Title>
            {change.before === 0 ? 'Серия началась!' : 'Серия продлена!'}
          </Dialog.Title>
          <StreakSuccessHero days={change.after} previous={change.before} />
          <Dialog.Description className="streak-celebration__hint">
            {milestone && 'Новый рубеж! '}
            Возвращайся завтра, чтобы продолжить серию.
          </Dialog.Description>
          <Button ref={next} onClick={onContinue}>
            Продолжить
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
