import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/shared/lib/classes';

export interface NativeSelectOption {
  /** Unique, non-empty value. An empty value is reserved for the placeholder. */
  value: string;
  label: string;
}

export interface NativeSelectProps {
  label: string;
  options: readonly NativeSelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  error?: string | undefined;
  hint?: string | undefined;
  /** Mark the field invalid without its own message (a group shows one). */
  invalid?: boolean;
  disabled?: boolean;
  /** Hide the visible label (the select keeps it for screen readers). */
  hideLabel?: boolean;
  autoComplete?: string;
  className?: string;
}

/**
 * Список выбора на системном переключателе браузера. На телефоне это родное
 * колесо или нижний лист: список не закрывает поля, листается пальцем и не
 * обрезает текст в узкой колонке (в отличие от своего выпадающего списка).
 */
export function NativeSelect({
  label,
  options,
  value,
  onValueChange,
  id,
  name,
  placeholder = 'Выберите вариант',
  error,
  hint,
  invalid = false,
  disabled = false,
  hideLabel = false,
  autoComplete,
  className,
}: NativeSelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const messageId = `${selectId}-message`;
  const message = error ?? hint;

  return (
    <div className={cn('dropdown', 'native-select', className)}>
      <label
        htmlFor={selectId}
        className={cn(
          'dropdown-label',
          hideLabel && 'native-select-label-hidden',
        )}
      >
        {label}
      </label>
      <span className="native-select-box">
        <select
          id={selectId}
          name={name}
          className="native-select-control"
          value={value}
          disabled={disabled}
          autoComplete={autoComplete}
          data-empty={value === '' ? '' : undefined}
          aria-invalid={Boolean(error) || invalid}
          aria-describedby={message ? messageId : undefined}
          onChange={(event) => {
            onValueChange(event.target.value);
          }}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="native-select-chevron"
          size={18}
          aria-hidden="true"
        />
      </span>
      {message && (
        <p
          id={messageId}
          className={error ? 'field-error' : 'field-hint'}
          role={error ? 'alert' : undefined}
        >
          {message}
        </p>
      )}
    </div>
  );
}
