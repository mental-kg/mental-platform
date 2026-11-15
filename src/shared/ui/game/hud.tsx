import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { BoltIcon, XpIcon } from './icons';

/** Число, которое при изменении «перелистывается» снизу вверх. */
function FlipNumber({
  value,
  className,
}: {
  value: number;
  className?: string | undefined;
}) {
  const reduced = useReducedMotion() ?? false;
  const [track, setTrack] = useState({ value, direction: 1 });
  if (track.value !== value)
    setTrack({ value, direction: value >= track.value ? 1 : -1 });
  const direction = track.direction;
  return (
    <span className={['g-flip', className].filter(Boolean).join(' ')}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={
            reduced ? false : { y: `${String(direction * 100)}%`, opacity: 0 }
          }
          animate={{ y: 0, opacity: 1 }}
          exit={
            reduced
              ? { opacity: 0 }
              : { y: `${String(-direction * 100)}%`, opacity: 0 }
          }
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Серия дней. При увеличении молния вспыхивает и подпрыгивает. */
export function StreakCounter({
  days,
  activeToday,
}: {
  days: number;
  activeToday: boolean;
}) {
  const reduced = useReducedMotion() ?? false;
  const [seen, setSeen] = useState({ days, pulse: 0 });
  if (seen.days !== days)
    setSeen({ days, pulse: days > seen.days ? seen.pulse + 1 : seen.pulse });
  const pulse = seen.pulse;
  return (
    <span
      className={[
        'g-hud',
        'g-hud--streak',
        activeToday ? 'is-active' : 'is-idle',
      ].join(' ')}
      aria-label={`Серия: ${String(days)} дн.${activeToday ? '' : ', сегодня ещё не продлена'}`}
    >
      <motion.span
        key={pulse}
        className="g-hud__icon"
        initial={false}
        animate={
          pulse && !reduced
            ? { scale: [1, 1.5, 0.9, 1], rotate: [0, -12, 8, 0] }
            : {}
        }
        transition={{ duration: 0.6 }}
      >
        <BoltIcon size={22} active={activeToday} />
      </motion.span>
      <FlipNumber value={days} />
    </span>
  );
}

export function XpCounter({ xp }: { xp: number }) {
  return (
    <span className="g-hud g-hud--xp" aria-label={`Опыт: ${String(xp)} XP`}>
      <span className="g-hud__icon">
        <XpIcon size={20} />
      </span>
      <FlipNumber value={xp} />
    </span>
  );
}

/** Всплывающий «+10 XP» над элементом. Положите внутрь position: relative. */
export function XpGain({
  amount,
  trigger,
}: {
  amount: number;
  trigger: number;
}) {
  const reduced = useReducedMotion() ?? false;
  return (
    <AnimatePresence>
      {trigger > 0 && !reduced && (
        <motion.span
          key={trigger}
          className="g-xp-gain"
          initial={{ opacity: 0, y: 6, scale: 0.8 }}
          animate={{
            opacity: [0, 1, 1, 0],
            y: [6, -18, -26, -40],
            scale: [0.8, 1.1, 1, 1],
          }}
          transition={{ duration: 1.2, times: [0, 0.2, 0.7, 1] }}
        >
          +{amount} XP
        </motion.span>
      )}
    </AnimatePresence>
  );
}
