import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, Flag, X } from 'lucide-react';
import { complaintsOptions, sendComplaint } from '@/entities/complaint';
import { ApiError } from '@/shared/api';
import { track } from '@/shared/lib/analytics';
import { Button, Radio } from '@/shared/ui';
import './report-item.css';

const reasons = [
  'Опечатка или ошибка в тексте',
  'Мой ответ верный, но засчитан как неверный',
  'Неверный разбор',
  'Не загрузился рисунок или формула',
  'Другое',
] as const;

export function ReportItem({
  itemId,
  labeled = false,
}: {
  itemId: string;
  labeled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const detailsId = useId();
  const done = useRef<HTMLButtonElement>(null);
  const client = useQueryClient();
  const report = useMutation({
    mutationFn: (text: string) =>
      sendComplaint(itemId, text, new AbortController().signal),
    onSuccess: () => {
      track('complaint_sent', { item_id: itemId });
      void client.invalidateQueries({ queryKey: complaintsOptions().queryKey });
    },
  });
  const success = report.isSuccess;
  useEffect(() => {
    if (open && success) done.current?.focus();
  }, [open, success]);
  const limit = 2000 - reason.length - 2;

  function changeOpen(next: boolean) {
    if (!next && report.isPending) return;
    if (next) {
      report.reset();
      setReason('');
      setDetails('');
    }
    setOpen(next);
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason || details.length > limit || report.isPending) return;
    const note = details.trim();
    report.mutate(note ? reason + '. ' + note : reason);
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="material-action"
          data-labeled={labeled}
          aria-label="Сообщить об ошибке"
        >
          <Flag size={18} aria-hidden="true" />
          {labeled && <span>Сообщить об ошибке</span>}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay report-overlay" />
        <Dialog.Content className="dialog-content report-sheet">
          <div className="report-heading">
            <div>
              <Dialog.Title>Сообщить об ошибке</Dialog.Title>
              <Dialog.Description>
                {success
                  ? 'Сообщение отправлено'
                  : 'Выберите причину. При желании добавьте подробности.'}
              </Dialog.Description>
            </div>
            <Dialog.Close
              className="material-action"
              aria-label="Закрыть"
              disabled={report.isPending}
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </div>
          {success ? (
            <div role="status" className="report-success">
              <CircleCheck size={24} aria-hidden="true" />
              <p>Спасибо! Проверим задание.</p>
              <div className="report-actions">
                <Button asChild>
                  <Dialog.Close ref={done}>Готово</Dialog.Close>
                </Button>
              </div>
            </div>
          ) : (
            <form className="report-form" onSubmit={submit}>
              <fieldset disabled={report.isPending}>
                <legend>Причина</legend>
                {reasons.map((label) => (
                  <label key={label}>
                    <Radio
                      name={detailsId + '-reason'}
                      checked={reason === label}
                      onChange={() => {
                        setReason(label);
                      }}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <div className="report-details">
                <label htmlFor={detailsId}>Подробнее (необязательно)</label>
                <textarea
                  id={detailsId}
                  value={details}
                  rows={3}
                  maxLength={limit}
                  disabled={report.isPending}
                  aria-describedby={detailsId + '-count'}
                  onChange={(event) => {
                    setDetails(event.target.value);
                  }}
                />
                <small id={detailsId + '-count'}>
                  {details.length} / {limit}
                </small>
              </div>
              {report.isError && (
                <p role="alert" className="field-error">
                  {report.error instanceof ApiError &&
                  report.error.status === 429
                    ? 'Достигнут дневной лимит сообщений. Попробуйте позже.'
                    : 'Не удалось отправить сообщение. Повторите попытку.'}
                </p>
              )}
              <div className="report-actions">
                <Button variant="ghost" asChild>
                  <Dialog.Close disabled={report.isPending}>
                    Отмена
                  </Dialog.Close>
                </Button>
                <Button
                  type="submit"
                  disabled={!reason || details.length > limit}
                  loading={report.isPending}
                >
                  {report.isError ? 'Повторить' : 'Отправить'}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
