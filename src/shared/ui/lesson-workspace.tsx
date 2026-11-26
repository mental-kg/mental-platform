import { Check, Volume2, VolumeX, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { MathText } from './math-text';
import './learning-workspace.css';

export function focusLessonHeading(element: HTMLHeadingElement | null) {
  if (!element) return;
  element.focus({ preventScroll: true });
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
}

export function LessonHeader({
  close,
  title,
  status,
  progress,
  progressLabel,
  progressText,
  sound,
  accessory,
}: {
  close: ReactNode;
  title: ReactNode;
  status: ReactNode;
  progress: number;
  progressLabel: string;
  progressText?: string;
  sound?: { enabled: boolean; toggle: () => void };
  accessory?: ReactNode;
}) {
  const percent = Math.max(0, Math.min(100, progress));
  return (
    <header className="lesson-header">
      <div className="lesson-header__inner">
        {close}
        <div className="lesson-header__progress">
          <div className="lesson-header__labels">
            <span>{title}</span>
            <span>{status}</span>
          </div>
          <div
            className="lesson-progress"
            role="progressbar"
            aria-label={progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            aria-valuetext={progressText}
          >
            <span style={{ transform: `scaleX(${String(percent / 100)})` }} />
          </div>
        </div>
        {accessory}
        {sound && (
          <button
            type="button"
            className="lesson-icon-button"
            aria-label={sound.enabled ? 'Выключить звук' : 'Включить звук'}
            aria-pressed={sound.enabled}
            onClick={sound.toggle}
          >
            {sound.enabled ? (
              <Volume2 size={22} aria-hidden="true" />
            ) : (
              <VolumeX size={22} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </header>
  );
}

export function LessonChoice({
  group,
  marker,
  text,
  selected,
  result,
  onSelect,
}: {
  group: string;
  marker: string;
  text: string;
  selected: boolean;
  result?: 'correct' | 'incorrect' | undefined;
  onSelect: () => void;
}) {
  return (
    <label
      className={`lesson-option ${selected ? 'is-selected' : ''} ${result ? `is-${result}` : ''}`}
      data-answer-result={result}
    >
      <input
        type="radio"
        name={group}
        value={marker}
        checked={selected}
        aria-label={`${marker}. ${text}`}
        aria-description={
          result
            ? result === 'correct'
              ? 'Верный ответ'
              : 'Неверный ответ'
            : undefined
        }
        onChange={onSelect}
      />
      <span className="lesson-option__text">
        <MathText text={text} bigFractions />
      </span>
      <span className="lesson-option__result" aria-hidden="true">
        {result === 'correct' ? (
          <Check size={20} />
        ) : result === 'incorrect' ? (
          <X size={20} />
        ) : (
          marker
        )}
      </span>
    </label>
  );
}
