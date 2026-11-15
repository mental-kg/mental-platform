import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { CheckIcon, CloseIcon } from './icons';

export type AnswerChoiceState =
  'idle' | 'selected' | 'correct' | 'wrong' | 'dimmed';

type AnswerChoiceProps = {
  /** Номер-подсказка клавиши (1–9). */
  hotkey?: number | undefined;
  state: AnswerChoiceState;
  name: string;
  value: string;
  disabled?: boolean | undefined;
  onSelect: (value: string) => void;
  children: ReactNode;
};

/**
 * Вариант ответа на нативном radio. «Выбран» ≠ «верно»: зелёный и красный появляются
 * только после ответа сервера (/check). Верный слегка увеличивается, неверный трясётся.
 */
export function AnswerChoice({
  hotkey,
  state,
  name,
  value,
  disabled,
  onSelect,
  children,
}: AnswerChoiceProps) {
  const reduced = useReducedMotion() ?? false;
  const animate =
    reduced || state === 'idle' || state === 'selected' || state === 'dimmed'
      ? { x: 0, scale: 1 }
      : state === 'correct'
        ? { scale: [1, 1.04, 1], x: 0 }
        : { x: [0, -10, 10, -7, 7, 0], scale: 1 };
  return (
    <motion.label
      className={['g-choice', `is-${state}`].join(' ')}
      animate={animate}
      transition={{ duration: state === 'correct' ? 0.36 : 0.32 }}
    >
      <input
        type="radio"
        className="g-choice__input"
        name={name}
        value={value}
        checked={state !== 'idle' && state !== 'dimmed'}
        disabled={disabled}
        onChange={() => {
          onSelect(value);
        }}
      />
      {hotkey !== undefined && (
        <span className="g-choice__key" aria-hidden="true">
          {hotkey}
        </span>
      )}
      <span className="g-choice__body">{children}</span>
      {(state === 'correct' || state === 'wrong') && (
        <motion.span
          className="g-choice__mark"
          aria-hidden="true"
          initial={reduced ? false : { scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 18 }}
        >
          {state === 'correct' ? (
            <CheckIcon size={18} />
          ) : (
            <CloseIcon size={18} />
          )}
        </motion.span>
      )}
    </motion.label>
  );
}
