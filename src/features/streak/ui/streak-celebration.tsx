import { useEffect, useRef, useState, type CSSProperties } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check } from 'lucide-react';
import type { StreakChange } from '@/shared/lib/streak-change';
import { Button } from '@/shared/ui';
import { MikiPeek, useMikiReducedMotion } from '@/shared/ui/miki';
import { dayCount, dayUnit, milestones } from '../model/streak';
import { FlameIcon } from './flame-icon';
import { StreakSparkles } from './streak-sparkles';
import './streak.css';

const timings = [450, 750, 1150, 1500, 1800];
const confetti = Array.from(
  { length: 16 },
  (_, index) =>
    ({
      '--confetti-x': `${String((index - 7.5) * 16)}px`,
      '--confetti-y': `${String(30 + ((index * 19) % 70))}px`,
      '--confetti-delay': `${String((index % 5) * 35)}ms`,
      '--confetti-color': [
        '#ff9600',
        '#ffd15e',
        'var(--primary)',
        'var(--attention)',
      ][index % 4],
    }) as CSSProperties,
);

export function StreakCelebration({
  change,
  onContinue,
}: {
  change: StreakChange;
  onContinue: () => void;
}) {
  const [phase, setPhase] = useState(0);
  const reducedMotion = useMikiReducedMotion();
  const step = reducedMotion ? timings.length : phase;
  const content = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const ready = step >= timings.length;
  const lit = step >= 1;
  const rolled = step >= 2;
  const checked = step >= 3;
  const miki = step >= 4;
  const milestone = milestones.includes(change.after);

  useEffect(() => {
    if (reducedMotion) return;
    const timers = timings.map((delay, index) =>
      window.setTimeout(() => {
        setPhase(index + 1);
      }, delay),
    );
    return () => {
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (ready) next.current?.focus();
  }, [ready]);

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay streak-overlay" />
        <Dialog.Content
          ref={content}
          className="dialog-content streak-theme streak-celebration"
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
            (next.current ?? content.current)?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
          }}
        >
          <Dialog.Title>Серия продлена!</Dialog.Title>
          <Dialog.Description className="sr-only">
            {dayCount(change.after)} подряд
          </Dialog.Description>
          <div className="streak-celebration__flame" data-ignited={lit}>
            <FlameIcon lit={lit} size={96} />
            {lit && !reducedMotion && <StreakSparkles />}
            {miki && <MikiPeek className="streak-celebration__miki" />}
          </div>
          <div
            className="streak-celebration__count"
            data-lit={lit}
            aria-hidden="true"
          >
            <strong className="streak-card__number">
              {rolled && !reducedMotion && (
                <span className="streak-roll-old">{change.before}</span>
              )}
              <span
                className={
                  rolled && !reducedMotion ? 'streak-roll-new' : undefined
                }
              >
                {rolled ? change.after : change.before}
              </span>
            </strong>
            <span>{dayUnit(rolled ? change.after : change.before)} подряд</span>
          </div>
          <div
            className="streak-celebration__today"
            data-done={checked}
            aria-hidden="true"
          >
            {checked && <Check size={19} strokeWidth={3} />}
          </div>
          <p className="streak-celebration__hint" data-visible={checked}>
            Возвращайся завтра — будет {dayCount(change.after + 1)}.
          </p>
          <div className="streak-celebration__note" data-visible={miki}>
            {change.after === 7
              ? 'Целая неделя без пропусков! Ты в ударе 🔥'
              : milestone
                ? `${dayCount(change.after)} подряд — новый рубеж!`
                : `${dayCount(change.after)} подряд! Не останавливайся.`}
          </div>
          {miki && milestone && !reducedMotion && (
            <div className="streak-confetti" aria-hidden="true">
              {confetti.map((style, index) => (
                <i key={index} style={style} />
              ))}
            </div>
          )}
          <Button
            ref={next}
            disabled={!ready}
            data-visible={ready}
            onClick={onContinue}
          >
            Продолжить
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
