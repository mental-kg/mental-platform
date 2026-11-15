import type { ComponentProps } from 'react';
import { TextField } from './text-field';

type Props = Omit<
  ComponentProps<typeof TextField>,
  'value' | 'onChange' | 'type' | 'inputMode' | 'autoComplete'
> & {
  value: string;
  onCodeChange: (value: string) => void;
};

export function OneTimeCodeInput({ onCodeChange, ...props }: Props) {
  return (
    <TextField
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      onChange={(event) => {
        onCodeChange(event.target.value.replace(/\D/g, '').slice(0, 6));
      }}
    />
  );
}
