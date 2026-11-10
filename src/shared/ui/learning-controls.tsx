import { useId, useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/shared/lib/classes';

export function Surface({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('ui-surface', className)} {...props} />;
}

export function Chip({
  selected,
  className,
  ...props
}: ComponentProps<'button'> & { selected: boolean }) {
  return (
    <button
      type="button"
      className={cn('ui-chip', className)}
      aria-pressed={selected}
      {...props}
    />
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      className="ui-avatar"
      style={{ width: size, height: size }}
      aria-label={name}
    >
      {name.trim().slice(0, 1).toLocaleUpperCase('ru')}
    </span>
  );
}

type FieldProps = {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
};

export function Input({
  label,
  error,
  hint,
  id,
  type,
  className,
  ...props
}: ComponentProps<'input'> & FieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const messageId = `${inputId}-message`;
  const describedBy =
    [props['aria-describedby'], error || hint ? messageId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div className={cn('text-field', className)}>
      <label htmlFor={inputId}>{label}</label>
      <div className="ui-input-wrap">
        <input
          {...props}
          id={inputId}
          type={type === 'password' && visible ? 'text' : type}
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={describedBy}
        />
        {type === 'password' && (
          <button
            type="button"
            className="ui-password-toggle"
            aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={visible}
            onClick={() => {
              setVisible(!visible);
            }}
          >
            {visible ? (
              <EyeOff size={18} aria-hidden="true" />
            ) : (
              <Eye size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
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

export function Select({
  label,
  error,
  hint,
  options,
  id,
  className,
  ...props
}: ComponentProps<'select'> &
  FieldProps & { options: readonly { value: string; label: string }[] }) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const messageId = `${selectId}-message`;
  return (
    <div className={cn('text-field', className)}>
      <label htmlFor={selectId}>{label}</label>
      <select
        {...props}
        id={selectId}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={
          [props['aria-describedby'], error || hint ? messageId : undefined]
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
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

export function AnswerOption({
  children,
  marker,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { marker: string }) {
  return (
    <label className={cn('ui-answer-option', className)}>
      <input type="radio" {...props} />
      <span className="ui-answer-marker" aria-hidden="true">
        {marker}
      </span>
      <span>{children}</span>
    </label>
  );
}
