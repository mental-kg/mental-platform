import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  remindersConfigOptions,
  remindersStatusOptions,
} from '../api/reminders';
import { shouldOfferReminders } from '../model/push';
import { Alert } from '@/shared/ui';
import { dismissPrompt, isPromptDismissed } from '../model/prompt-dismissal';

/** Gentle nudge for a student whose reminders are on but no channel is connected. */
export function ReminderPrompt() {
  const [dismissed, setDismissed] = useState(isPromptDismissed);
  const config = useQuery(remindersConfigOptions());
  const status = useQuery(remindersStatusOptions());
  if (dismissed || !config.data || !status.data) return null;
  const offer = shouldOfferReminders({
    remindersOn: status.data.reminders,
    telegramLinked: status.data.telegram_linked,
    pushDevices: status.data.push_devices,
    telegramBot: config.data.telegram_bot,
    vapidKey: config.data.vapid_public_key,
  });
  if (!offer) return null;
  return (
    <Alert
      className="reminder-prompt"
      title="Подключи напоминания"
      dismissLabel="Скрыть напоминание"
      onDismiss={() => {
        dismissPrompt();
        setDismissed(true);
      }}
      action={
        <Link to="/settings" hash="study">
          Выбрать: Telegram или браузер
        </Link>
      }
    >
      Мы напомним о занятии вовремя, чтобы ты не пропускал день.
    </Alert>
  );
}
