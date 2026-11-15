import { useEffect, useId, useState, type SubmitEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Flag, X } from 'lucide-react';
import { complaintsOptions, sendComplaint } from '@/entities/complaint';
import { ApiError } from '@/shared/api';
import { reportFlagIllustration } from '@/shared/illustrations';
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

export function ReportItem({ itemId }: { itemId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const detailsId = useId();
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
    if (!open || !success) return;
    const timer = window.setTimeout(() => {
      setOpen(false);
    }, 2000);
    return () => {
      window.clearTimeout(timer);
    };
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
        <Button type="button" variant="ghost" className="report-trigger">
          <Flag size={16} aria-hidden="true" />
          Ошибка в задании?
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay report-overlay" />
        <Dialog.Content className="dialog-content report-sheet">
          <div className="report-heading">
            <Dialog.Title>Ошибка в задании?</Dialog.Title>
            <Dialog.Close
              className="ui-icon-button"
              aria-label="Закрыть"
              disabled={report.isPending}
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Выберите, что не так с заданием.
          </Dialog.Description>
          {success ? (
            <div role="status" className="report-success">
              <img
                src={reportFlagIllustration}
                alt=""
                width={128}
                height={96}
              />
              <p>Спасибо! Проверим задание и исправим.</p>
              <Button asChild>
                <Dialog.Close>Готово</Dialog.Close>
              </Button>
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
              {report.isError && (
                <p role="alert" className="field-error">
                  {report.error instanceof ApiError &&
                  report.error.status === 429
                    ? 'Достигнут дневной лимит сообщений. Попробуйте позже.'
                    : 'Не удалось отправить сообщение. Повторите попытку.'}
                </p>
              )}
              <Button
                type="submit"
                disabled={!reason || details.length > limit}
                loading={report.isPending}
              >
                {report.isError ? 'Повторить' : 'Отправить'}
              </Button>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
