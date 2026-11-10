import { useId, type ReactNode } from 'react';
import { Checkbox, type CheckboxProps } from './checkbox';
import { Radio } from './radio';
import { cn } from '@/shared/lib/classes';

type Props = Omit<CheckboxProps, 'children'> & {
  type?: 'radio' | 'checkbox';
  label: ReactNode;
  description?: string;
  marker?: string;
  feedback?: 'correct' | 'incorrect';
};

export function ChoiceCard({
  type = 'radio',
  label,
  description,
  marker,
  feedback,
  className,
  ...props
}: Props) {
  const labelId = useId();
  const descriptionId = useId();
  const feedbackId = useId();
  const Control = type === 'checkbox' ? Checkbox : Radio;
  const describedBy =
    [
      props['aria-describedby'],
      description ? descriptionId : undefined,
      feedback ? feedbackId : undefined,
    ]
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <label className={cn('choice-card', className)} data-feedback={feedback}>
      <Control
        {...props}
        aria-labelledby={props['aria-labelledby'] ?? labelId}
        aria-describedby={describedBy}
      />
      {marker && (
        <span className="choice-marker" aria-hidden="true">
          {marker}
        </span>
      )}
      <span className="choice-copy">
        <span id={labelId}>{label}</span>
        {description && <small id={descriptionId}>{description}</small>}
      </span>
      {feedback && (
        <span id={feedbackId} className="choice-feedback">
          {feedback === 'correct' ? 'Верно' : 'Неверно'}
        </span>
      )}
    </label>
  );
}
