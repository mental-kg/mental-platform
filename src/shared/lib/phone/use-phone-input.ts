import {
  useEffect,
  useRef,
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import {
  formatKyrgyzPhone,
  localPhoneDigits,
  phoneCaretPosition,
  phonePrefix,
} from './phone';

/** Keep edits anchored to digits rather than the punctuation inserted by the mask. */
export function usePhoneInput(
  value: string,
  onValueChange: (value: string) => void,
) {
  const frame = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current ?? 0);
    },
    [],
  );

  return {
    value,
    onClick(event: MouseEvent<HTMLInputElement>) {
      const input = event.currentTarget;
      if (
        input.selectionStart === input.selectionEnd &&
        (input.selectionStart ?? 0) < phonePrefix.length
      )
        input.setSelectionRange(phonePrefix.length, phonePrefix.length);
    },
    onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      const input = event.currentTarget;
      if (
        event.key === 'Backspace' &&
        input.selectionStart === input.selectionEnd &&
        (input.selectionStart ?? 0) <= phonePrefix.length
      )
        event.preventDefault();
    },
    onChange(event: ChangeEvent<HTMLInputElement>) {
      const input = event.currentTarget;
      const raw = input.value;
      let cursorDigits = localPhoneDigits(
        raw.slice(0, input.selectionStart ?? raw.length),
      ).length;
      let digits = localPhoneDigits(raw);
      const inputType =
        'inputType' in event.nativeEvent
          ? event.nativeEvent.inputType
          : undefined;
      if (digits === localPhoneDigits(value)) {
        if (inputType === 'deleteContentBackward' && cursorDigits > 0) {
          digits =
            digits.slice(0, cursorDigits - 1) + digits.slice(cursorDigits);
          cursorDigits -= 1;
        } else if (inputType === 'deleteContentForward') {
          digits =
            digits.slice(0, cursorDigits) + digits.slice(cursorDigits + 1);
        }
      }
      const formatted = digits ? formatKyrgyzPhone(digits) : '';
      onValueChange(formatted);
      cancelAnimationFrame(frame.current ?? 0);
      frame.current = requestAnimationFrame(() => {
        if (
          document.activeElement === input &&
          input.value === formatted &&
          input.selectionStart === input.selectionEnd
        ) {
          const position = phoneCaretPosition(formatted, cursorDigits);
          input.setSelectionRange(position, position);
        }
      });
    },
    onBlur() {
      if (localPhoneDigits(value).length === 0) onValueChange('');
    },
  };
}
