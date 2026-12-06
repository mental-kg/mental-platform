import { useId, type ReactNode, type Ref } from 'react';
import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/shared/lib/classes';

export interface DropdownOption {
  /** Unique, non-empty value. An empty value is reserved for the placeholder. */
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface DropdownProps {
  label: string;
  options: readonly DropdownOption[];
  value: string;
  onValueChange: (value: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  hint?: string | undefined;
  error?: string | undefined;
  /** Mark the field invalid without its own message (a group shows one). */
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  icon?: ReactNode;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}

/** Single-choice field. Actions and navigation belong in a menu, not a listbox. */
export function Dropdown({
  label,
  options,
  value,
  onValueChange,
  id,
  name,
  placeholder = 'Выберите вариант',
  hint,
  error,
  invalid = false,
  disabled = false,
  required = false,
  icon,
  className,
  ref,
}: DropdownProps) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const labelId = `${triggerId}-label`;
  const messageId = `${triggerId}-message`;
  const empty = options.length === 0;
  const message =
    error ?? hint ?? (empty ? 'Нет доступных вариантов' : undefined);

  return (
    <div className={cn('dropdown', className)}>
      <label id={labelId} htmlFor={triggerId} className="dropdown-label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <Select.Root
        value={value}
        onValueChange={onValueChange}
        name={name}
        disabled={disabled || empty}
        required={required}
      >
        <Select.Trigger
          ref={ref}
          id={triggerId}
          className="dropdown-trigger"
          aria-labelledby={labelId}
          aria-describedby={message ? messageId : undefined}
          aria-invalid={Boolean(error) || invalid}
        >
          {icon && (
            <span className="dropdown-icon" aria-hidden="true">
              {icon}
            </span>
          )}
          <span className="dropdown-value">
            <Select.Value placeholder={empty ? 'Нет вариантов' : placeholder} />
          </span>
          <Select.Icon asChild>
            <ChevronDown
              className="dropdown-chevron"
              size={18}
              aria-hidden="true"
            />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            className="dropdown-content"
            position="popper"
            sideOffset={8}
            collisionPadding={16}
            aria-labelledby={labelId}
          >
            <Select.ScrollUpButton
              className="dropdown-scroll"
              aria-hidden="true"
            >
              <ChevronUp size={16} />
            </Select.ScrollUpButton>
            <Select.Viewport className="dropdown-viewport">
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  textValue={option.label}
                  disabled={option.disabled}
                  className="dropdown-option"
                >
                  <span className="dropdown-option-copy">
                    <Select.ItemText>{option.label}</Select.ItemText>
                    {option.description && (
                      <span className="dropdown-description">
                        {option.description}
                      </span>
                    )}
                  </span>
                  <Select.ItemIndicator className="dropdown-check">
                    <Check size={18} strokeWidth={2.5} aria-hidden="true" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
            <Select.ScrollDownButton
              className="dropdown-scroll"
              aria-hidden="true"
            >
              <ChevronDown size={16} />
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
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
