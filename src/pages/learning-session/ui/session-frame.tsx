import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Clock3, X } from 'lucide-react';
import type { LearnSubject } from '@/entities/learning-path';
import { Button, LessonDialog, LessonHeader } from '@/shared/ui';
import { timerLabel } from '../model/session-flow';

export function SessionFrame({
  title,
  done,
  total,
  questionNumber,
  topic,
  ms,
  subject,
  unitSlug,
  result,
  body,
  footer,
  wide,
  sound,
  busy,
}: {
  title: string;
  done: number;
  total: number;
  topic?: string | undefined;
  questionNumber?: number | undefined;
  ms: number | null;
  subject?: LearnSubject | undefined;
  unitSlug?: string | null;
  result?: boolean;
  body: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  sound: { enabled: boolean; toggle: () => void };
  busy?: boolean;
}) {
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const search = subject
    ? { subject, ...(unitSlug ? { unit: unitSlug } : {}) }
    : {};
  const count = `${String(Math.min(done, total))} из ${String(total)}`;
  return (
    <div className="lesson-workspace lesson-workspace--practice learn-session-workspace">
      <LessonHeader
        title={topic ? `${title} · ${topic}` : title}
        status={
          result
            ? 'Занятие завершено'
            : questionNumber
              ? `Вопрос ${String(questionNumber)} из ${String(total)}`
              : `Принято ответов: ${count}`
        }
        progress={total ? (100 * done) / total : 0}
        progressLabel="Прогресс занятия"
        progressText={count}
        sound={sound}
        close={
          result ? (
            <Link
              className="lesson-icon-button"
              to="/path"
              search={search}
              aria-label="К пути"
            >
              <X size={24} aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              className="lesson-icon-button"
              disabled={busy}
              aria-label="Закрыть занятие"
              onClick={() => {
                setLeaving(true);
              }}
            >
              <X size={24} aria-hidden="true" />
            </button>
          )
        }
        accessory={
          ms !== null && (
            <span
              className="learn-session-timer"
              role="timer"
              data-urgent={ms <= 60000}
              aria-label="Осталось времени"
            >
              <Clock3 size={16} aria-hidden="true" />
              {timerLabel(ms)}
            </span>
          )
        }
      />
      <main
        className="lesson-main learn-session-body"
        data-wide={Boolean(wide)}
        id="platform-main"
      >
        <h1 className="sr-only">{title}</h1>
        {body}
      </main>
      {footer}
      <LessonDialog
        open={leaving && !result}
        onOpenChange={setLeaving}
        title="Выйти из занятия?"
        description={`Принятые ответы сохранены. ${ms === null ? 'Продолжишь с этого места.' : 'Таймер продолжит идти.'}`}
      >
        <div className="lesson-dialog__actions">
          <Button
            variant="ghost"
            onClick={() => void navigate({ to: '/path', search })}
          >
            Выйти
          </Button>
          <Button
            onClick={() => {
              setLeaving(false);
            }}
          >
            Остаться
          </Button>
        </div>
      </LessonDialog>
    </div>
  );
}
