import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  remindersConfigOptions,
  remindersStatusOptions,
  useLinkTelegram,
  useRefreshReminders,
  useSyncPreferencesOnNewChannel,
  useUnlinkTelegram,
} from '../api/reminders';
import {
  browserChannelView,
  telegramChannelView,
  type BrowserChannel,
} from '../model/push';
import { errorMessage } from '@/shared/api';
import { Button, LoadingState, useToast } from '@/shared/ui';
import { useBrowserPush } from '../model/use-browser-push';
import './reminder-channels.css';

const browserHints: Partial<Record<BrowserChannel, string>> = {
  unsupported:
    'Этот браузер не умеет показывать напоминания. Подключи Telegram.',
  'unsupported-ios':
    'На iPhone уведомления браузера работают, если добавить сайт на экран «Домой». Проще подключить Telegram.',
  denied:
    'Уведомления для сайта запрещены. Разреши их в настройках браузера или подключи Telegram.',
};

function Channel({
  name,
  status,
  children,
  hint,
  active,
}: {
  name: string;
  status: string;
  active?: boolean;
  hint?: string | undefined;
  children?: React.ReactNode;
}) {
  return (
    <li className="reminder-channel" data-active={active ? 'true' : undefined}>
      <div className="reminder-channel-text">
        <strong>{name}</strong>
        <span>{status}</span>
        {hint && <small>{hint}</small>}
      </div>
      {children}
    </li>
  );
}

/** «Куда напоминать»: Telegram and this browser, with their live status. */
export function ReminderChannels() {
  const config = useQuery(remindersConfigOptions());
  const status = useQuery(remindersStatusOptions());
  const refresh = useRefreshReminders();
  const toast = useToast();
  const link = useLinkTelegram();
  const unlink = useUnlinkTelegram();
  const push = useBrowserPush(() => void refresh());
  const [manualLink, setManualLink] = useState<string>();
  useSyncPreferencesOnNewChannel(
    status.data &&
      Number(status.data.telegram_linked) + status.data.push_devices,
  );

  if (config.isPending || status.isPending)
    return <LoadingState text="Загружаем каналы напоминаний…" />;
  if (!config.data || !status.data)
    return (
      <>
        <p role="alert">Не удалось загрузить каналы напоминаний.</p>
        <Button
          variant="outline"
          onClick={() => {
            void config.refetch();
            void status.refetch();
          }}
        >
          Повторить
        </Button>
      </>
    );

  const telegram = telegramChannelView({
    bot: config.data.telegram_bot,
    linked: status.data.telegram_linked,
  });
  const browser = browserChannelView({
    vapidKey: config.data.vapid_public_key,
    support: push.support,
    subscribed: push.subscribed,
  });
  const vapidKey = config.data.vapid_public_key;

  function connectTelegram() {
    setManualLink(undefined);
    link.mutate(undefined, {
      onSuccess: ({ url }) => {
        const opened = window.open(url, '_blank', 'noopener');
        if (!opened) setManualLink(url);
      },
    });
  }

  if (telegram === 'hidden' && browser === 'hidden')
    return <p>Каналы напоминаний пока недоступны.</p>;

  return (
    <>
      <ul className="reminder-channels" aria-label="Куда напоминать">
        {telegram !== 'hidden' && (
          <Channel
            name="Telegram"
            status={telegram === 'on' ? 'Подключён' : 'Не подключён'}
            active={telegram === 'on'}
            hint={
              telegram === 'off' && (link.isSuccess || manualLink)
                ? 'Нажми «Запустить» в Telegram и вернись сюда: статус обновится сам.'
                : undefined
            }
          >
            {telegram === 'on' ? (
              <Button
                variant="outline"
                loading={unlink.isPending}
                onClick={() => {
                  unlink.mutate(undefined, {
                    onSuccess: () => {
                      toast({ text: 'Telegram отключён' });
                    },
                  });
                }}
              >
                Отключить
              </Button>
            ) : (
              <Button loading={link.isPending} onClick={connectTelegram}>
                Подключить
              </Button>
            )}
          </Channel>
        )}
        {browser !== 'hidden' && (
          <Channel
            name="Браузер на этом устройстве"
            status={
              browser === 'on'
                ? 'Включено'
                : browser === 'off'
                  ? 'Не включено'
                  : 'Недоступно'
            }
            active={browser === 'on'}
            hint={browserHints[browser]}
          >
            {browser === 'on' && (
              <Button
                variant="outline"
                loading={push.busy}
                onClick={() => {
                  void push.disable().then((done) => {
                    if (done) toast({ text: 'Уведомления отключены' });
                  });
                }}
              >
                Отключить
              </Button>
            )}
            {browser === 'off' && vapidKey && (
              <Button
                loading={push.busy}
                onClick={() => {
                  void push.enable(vapidKey).then((done) => {
                    if (done) toast({ text: 'Уведомления включены' });
                  });
                }}
              >
                Включить на этом устройстве
              </Button>
            )}
          </Channel>
        )}
      </ul>
      {manualLink && (
        <p>
          Если Telegram не открылся,{' '}
          <a href={manualLink} target="_blank" rel="noopener noreferrer">
            открой ссылку вручную
          </a>
          .
        </p>
      )}
      {link.isError && (
        <p role="alert" className="field-error">
          {errorMessage(link.error)}
        </p>
      )}
      {unlink.isError && (
        <p role="alert" className="field-error">
          {errorMessage(unlink.error)}
        </p>
      )}
      {push.error === 'permission' && (
        <p role="alert" className="field-error">
          Без разрешения браузер не сможет напоминать. Разреши уведомления или
          подключи Telegram.
        </p>
      )}
      {push.error === 'failed' && (
        <p role="alert" className="field-error">
          Не удалось изменить уведомления браузера. Попробуй ещё раз.
        </p>
      )}
    </>
  );
}
