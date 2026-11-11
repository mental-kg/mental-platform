import { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from '@tanstack/react-router';
import { BookOpen, ListChecks, X } from 'lucide-react';
import lessonArt from '@/shared/illustrations/lesson-quarters.svg';
import './course-start-dialog.css';

export function CourseStartDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="course-start-overlay" />
        <Dialog.Content
          className="course-start-dialog"
          onOpenAutoFocus={() => {
            opener.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
        >
          <div className="course-start-dialog__art" aria-hidden="true">
            <img src={lessonArt} width="160" height="120" alt="" />
          </div>
          <Dialog.Close
            className="course-start-dialog__close"
            aria-label="Закрыть окно"
          >
            <X size={22} />
          </Dialog.Close>
          <div className="course-start-dialog__body">
            <Dialog.Title>Доли и проценты</Dialog.Title>
            <Dialog.Description className="course-start-dialog__facts">
              <span>
                <BookOpen size={19} aria-hidden="true" />3 объяснения
              </span>
              <span>
                <ListChecks size={19} aria-hidden="true" />5 заданий
              </span>
            </Dialog.Description>
          </div>
          <div className="course-start-dialog__actions">
            <Link
              to="/courses/lesson-preview"
              search={{ entry: 'lesson' }}
              className="ui-button ui-button-primary"
            >
              Начать урок
            </Link>
            <Link
              to="/courses/lesson-preview"
              search={{ entry: 'theory' }}
              className="ui-button ui-button-ghost"
            >
              Читать теорию
            </Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
