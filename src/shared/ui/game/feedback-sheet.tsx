import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Miki } from '../miki';
import { GameButton } from './game-button';
import { CheckIcon, CloseIcon } from './icons';

export type FeedbackStatus = 'answering' | 'checking' | 'correct' | 'wrong';

type FeedbackSheetProps = {
  status: FeedbackStatus;
  canCheck: boolean;
  onCheck: () => void;
  onContinue: () => void;
  busy?: boolean;
  continueLabel?: string;
  praise?: string | undefined;
  correctAnswer?: ReactNode | undefined;
  explanation?: ReactNode | undefined;
  message?: ReactNode;
};

/**
 * Feedback and the next action for the answer confirmed by the caller.
 */
export function FeedbackSheet({
  status,
  canCheck,
  onCheck,
  onContinue,
  busy,
  continueLabel = 'Продолжить',
  praise = 'Отлично!',
  correctAnswer,
  explanation,
  message,
}: FeedbackSheetProps) {
  const reduced = useReducedMotion() ?? false;
  const resolved = status === 'correct' || status === 'wrong';
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (resolved) continueRef.current?.focus();
  }, [resolved]);

  return (
    <footer className={['g-sheet', resolved ? `is-${status}` : ''].join(' ')}>
      {message && (
        <div className="g-sheet__message" role="alert">
          {message}
        </div>
      )}
      {resolved ? (
        <motion.div
          key={status}
          className="g-sheet__inner"
          initial={reduced ? false : { y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={
            reduced
              ? { duration: 0 }
              : { type: 'spring', stiffness: 380, damping: 32 }
          }
        >
          <div className="g-sheet__result" role="status">
            <span className="g-sheet__badge">
              {status === 'correct' ? (
                <CheckIcon size={30} />
              ) : (
                <CloseIcon size={30} />
              )}
            </span>
            <div className="g-sheet__text">
              <p className="g-sheet__title">
                {status === 'correct'
                  ? praise
                  : correctAnswer
                    ? 'Правильный ответ'
                    : 'Пока неверно'}
              </p>
              {status === 'wrong' && correctAnswer && (
                <div className="g-sheet__answer">{correctAnswer}</div>
              )}
              {explanation && (
                <div className="g-sheet__explanation">{explanation}</div>
              )}
            </div>
            <span className="g-sheet__miki" aria-hidden="true">
              <Miki
                state={status === 'correct' ? 'correct' : 'wrong'}
                size={84}
                style={{ width: '100%' }}
                mouth
                label=""
              />
            </span>
          </div>
          <GameButton
            ref={continueRef}
            variant={status === 'correct' ? 'success' : 'danger'}
            disabled={busy}
            onClick={onContinue}
          >
            {busy ? 'Сохраняем…' : continueLabel}
          </GameButton>
        </motion.div>
      ) : (
        <div className="g-sheet__inner">
          <GameButton
            variant="primary"
            onClick={onCheck}
            disabled={!canCheck || status === 'checking'}
          >
            {status === 'checking' ? 'Проверяем…' : 'Проверить ответ'}
          </GameButton>
        </div>
      )}
    </footer>
  );
}
