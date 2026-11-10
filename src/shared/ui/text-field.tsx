import { useId, type ComponentProps } from 'react';
import { cn } from '@/shared/lib/classes';

type Props = ComponentProps<'input'> & {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
};
export function TextField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const describedBy =
    [props['aria-describedby'], error || hint ? messageId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div className={cn('text-field', className)}>
      <label htmlFor={inputId}>
        {label}
        {props.required && <span aria-hidden="true"> *</span>}
      </label>
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={describedBy}
      />
      {(error || hint) && (
        <p
          id={messageId}
          className={error ? 'field-error' : 'field-hint'}
          role={error ? 'alert' : undefined}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
