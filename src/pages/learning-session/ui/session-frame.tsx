import type { ReactNode } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { X } from 'lucide-react';
import type { LearnSubject } from '@/entities/learning-path';
import { ConfirmDialog } from '@/shared/ui';
import { timerLabel } from '../model/session-flow';

export function SessionFrame({
  title,
  done,
  total,
  ms,
  subject,
  result,
  body,
  footer,
  wide,
}: {
  title: string;
  done: number;
  total: number;
  ms: number | null;
  subject?: LearnSubject | undefined;
  result?: boolean;
  body: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const navigate = useNavigate();
  const search = subject ? { subject } : {};
  return (
    <main className="learn-workspace">
      <header className="learn-session-top">
        {result ? (
          <Link
            className="learn-session-close"
            to="/path"
            search={search}
            aria-label="К пути"
          >
            <X aria-hidden="true" />
          </Link>
        ) : (
          <ConfirmDialog
            disabled={false}
            trigger={<X aria-hidden="true" />}
            triggerLabel="Закрыть занятие"
            title="Выйти из занятия?"
            description={`Принятые ответы сохранены. ${ms === null ? 'Продолжишь с этого места.' : 'Таймер продолжит идти.'}`}
            confirmLabel="Выйти"
            cancelLabel="Остаться"
            safeCancel
            onConfirm={() => void navigate({ to: '/path', search })}
          />
        )}
        <progress
          value={Math.min(done, total)}
          max={Math.max(total, 1)}
          aria-label="Прогресс занятия"
        />
        <div className="learn-session-meta">
          <h1>{title}</h1>
          {!result && (
            <span>
              {Math.min(done, total)} из {total}
            </span>
          )}
          {ms !== null && (
            <span
              className="learn-session-timer"
              role="timer"
              data-urgent={ms <= 60000}
              aria-label="Осталось времени"
            >
              {timerLabel(ms)}
            </span>
          )}
        </div>
      </header>
      <div className="learn-session-body" data-wide={Boolean(wide)}>
        {body}
      </div>
      {footer}
    </main>
  );
}
