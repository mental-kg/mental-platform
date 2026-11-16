import type { ReactNode } from 'react';
import { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export function PlanDialog({
  title,
  description,
  toolbar,
  children,
  onClose,
  wide = false,
  immersive = false,
}: {
  title: string;
  description: string;
  toolbar?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  immersive?: boolean;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="plan-dialog-overlay" />
        <Dialog.Content
          className={`plan-dialog ${wide ? 'plan-dialog--wide' : ''} ${immersive ? 'plan-dialog--learning' : ''}`}
          onOpenAutoFocus={() => {
            opener.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
            else
              document
                .querySelector<HTMLButtonElement>('.plan-selected .ui-button')
                ?.focus();
          }}
        >
          <header className="plan-dialog__header">
            <Dialog.Close
              className="plan-icon-button plan-dialog__close"
              aria-label="Закрыть окно"
            >
              <X size={22} />
            </Dialog.Close>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Description>{description}</Dialog.Description>
            {toolbar}
          </header>
          <div className="plan-dialog__body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
