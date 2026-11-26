import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useState, type ReactNode } from 'react';
import { Button } from './button';
import { TextField } from './text-field';
interface Props {
  disabled: boolean;
  safeCancel?: boolean;
  trigger: ReactNode;
  triggerLabel?: string;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  confirmationText?: string;
  destructive?: boolean;
}
export function ConfirmDialog({
  disabled,
  safeCancel = false,
  trigger,
  triggerLabel,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  confirmationText,
  destructive = false,
}: Props) {
  const [typed, setTyped] = useState('');
  const confirmed =
    confirmationText === undefined ||
    typed.trim().toLowerCase() === confirmationText;
  return (
    <AlertDialog.Root
      onOpenChange={(open) => {
        if (open) setTyped('');
      }}
    >
      <AlertDialog.Trigger asChild>
        <Button
          variant={destructive ? 'ghost' : 'outline'}
          className={destructive ? 'field-error' : undefined}
          disabled={disabled}
          aria-label={triggerLabel}
        >
          {trigger}
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog-content">
          <AlertDialog.Title className="text-2xl font-semibold">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="dialog-description">
            {description}
          </AlertDialog.Description>
          {confirmationText && (
            <TextField
              label={'Введите слово «' + confirmationText + '»'}
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
              autoComplete="off"
            />
          )}
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <Button variant={safeCancel ? 'default' : 'outline'}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                variant={
                  destructive
                    ? 'destructive'
                    : safeCancel
                      ? 'outline'
                      : 'default'
                }
                disabled={!confirmed}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
