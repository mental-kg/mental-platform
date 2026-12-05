import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReminderChannels } from './reminder-channels';

type Config = { telegram_bot: string | null; vapid_public_key: string | null };
type Status = {
  telegram_linked: boolean;
  push_devices: number;
  reminders: boolean;
  reminder_time: string;
};
const vapid = 'SGVsbG8';
const defaultStatus: Status = {
  telegram_linked: false,
  push_devices: 0,
  reminders: true,
  reminder_time: '19:00',
};
const calls: { method: string; path: string; body: unknown }[] = [];

function mockServer(config: Config, status: Partial<Status> = {}) {
  let current = { ...defaultStatus, ...status };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const path = url.replace(/^.*?(?=\/reminders\/|\/me\/)/, '');
      const method = init?.method ?? 'GET';
      calls.push({
        method,
        path,
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
      });
      const json = (value: unknown) =>
        Promise.resolve(new Response(JSON.stringify(value), { status: 200 }));
      if (path === '/reminders/config') return json(config);
      if (path === '/me/reminders') return json(current);
      if (path === '/me/reminders/telegram/link')
        return json({
          url: 'https://t.me/mental_notify_bot?start=abc',
          expires_at: '2026-12-06T12:00:00Z',
        });
      if (path === '/me/reminders/telegram') {
        current = { ...current, telegram_linked: false };
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    }),
  );
}

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ReminderChannels />
    </QueryClientProvider>,
  );
}

function stubPush(permission: NotificationPermission = 'default') {
  const subscription = {
    endpoint: 'https://push.example.test/device-1',
    toJSON: () => ({
      endpoint: 'https://push.example.test/device-1',
      keys: { p256dh: 'p256', auth: 'auth' },
    }),
    unsubscribe: vi.fn(() => Promise.resolve(true)),
  };
  let saved: typeof subscription | null = null;
  const subscribe = vi.fn(() => {
    saved = subscription;
    return Promise.resolve(subscription);
  });
  const registration = {
    pushManager: { getSubscription: () => Promise.resolve(saved), subscribe },
  };
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register: vi.fn(() => Promise.resolve(registration)),
      ready: Promise.resolve(registration),
      getRegistration: () => Promise.resolve(registration),
    },
  });
  vi.stubGlobal('PushManager', vi.fn());
  const requestPermission = vi.fn(() => Promise.resolve('granted' as const));
  vi.stubGlobal('Notification', { permission, requestPermission });
  return { subscribe, subscription, requestPermission };
}

beforeEach(() => {
  calls.length = 0;
});
afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker');
  vi.unstubAllGlobals();
});

describe('ReminderChannels', () => {
  it('shows Telegram as not connected with a connect button', async () => {
    mockServer({ telegram_bot: 'mental_notify_bot', vapid_public_key: null });
    setup();
    expect(await screen.findByText('Не подключён')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Подключить' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Браузер на этом устройстве'),
    ).not.toBeInTheDocument();
  });

  it('shows a connected Telegram with a disconnect button', async () => {
    mockServer(
      { telegram_bot: 'mental_notify_bot', vapid_public_key: null },
      { telegram_linked: true },
    );
    setup();
    expect(await screen.findByText('Подключён')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Отключить' }));
    await waitFor(() => {
      expect(calls).toContainEqual(
        expect.objectContaining({
          method: 'DELETE',
          path: '/me/reminders/telegram',
        }),
      );
    });
  });

  it('opens the one-time link in a new tab', async () => {
    mockServer({ telegram_bot: 'mental_notify_bot', vapid_public_key: null });
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window);
    setup();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Подключить' }),
    );
    await waitFor(() => {
      expect(open).toHaveBeenCalledWith(
        'https://t.me/mental_notify_bot?start=abc',
        '_blank',
        'noopener',
      );
    });
    expect(await screen.findByText(/статус обновится сам/)).toBeVisible();
  });

  it('offers a manual link when the popup is blocked', async () => {
    mockServer({ telegram_bot: 'mental_notify_bot', vapid_public_key: null });
    vi.spyOn(window, 'open').mockReturnValue(null);
    setup();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Подключить' }),
    );
    expect(
      await screen.findByRole('link', { name: 'открой ссылку вручную' }),
    ).toHaveAttribute('href', 'https://t.me/mental_notify_bot?start=abc');
  });

  it('says channels are unavailable when both are off', async () => {
    mockServer({ telegram_bot: null, vapid_public_key: null });
    setup();
    expect(
      await screen.findByText('Каналы напоминаний пока недоступны.'),
    ).toBeInTheDocument();
  });

  it('explains an unsupported browser and keeps Telegram', async () => {
    mockServer({ telegram_bot: 'mental_notify_bot', vapid_public_key: vapid });
    setup();
    expect(
      await screen.findByText(/Этот браузер не умеет показывать напоминания/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Включить на этом устройстве' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Подключить' }),
    ).toBeInTheDocument();
  });

  it('explains the iPhone case', async () => {
    mockServer({ telegram_bot: 'mental_notify_bot', vapid_public_key: vapid });
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari',
    );
    setup();
    expect(
      await screen.findByText(/добавить сайт на экран «Домой»/),
    ).toBeInTheDocument();
  });

  it('explains denied permission', async () => {
    mockServer({ telegram_bot: null, vapid_public_key: vapid });
    stubPush('denied');
    setup();
    expect(
      await screen.findByText(/Уведомления для сайта запрещены/),
    ).toBeInTheDocument();
  });

  it('subscribes this browser and sends the subscription', async () => {
    mockServer({ telegram_bot: null, vapid_public_key: vapid });
    const push = stubPush();
    setup();
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Включить на этом устройстве',
      }),
    );
    await waitFor(() => {
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/me/reminders/push',
        body: {
          endpoint: 'https://push.example.test/device-1',
          keys: { p256dh: 'p256', auth: 'auth' },
        },
      });
    });
    expect(push.requestPermission).toHaveBeenCalledOnce();
    const options = push.subscribe.mock.calls[0] as unknown as [
      { userVisibleOnly: boolean; applicationServerKey: Uint8Array },
    ];
    expect(options[0].userVisibleOnly).toBe(true);
    expect(Array.from(options[0].applicationServerKey)).toEqual([
      72, 101, 108, 108, 111,
    ]);
    expect(await screen.findByText('Включено')).toBeInTheDocument();
  });

  it('does not subscribe when the user declines the permission', async () => {
    mockServer({ telegram_bot: null, vapid_public_key: vapid });
    const push = stubPush();
    push.requestPermission.mockResolvedValue('denied' as never);
    setup();
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Включить на этом устройстве',
      }),
    );
    expect(await screen.findByText(/Без разрешения браузер/)).toBeVisible();
    expect(push.subscribe).not.toHaveBeenCalled();
    expect(calls.some((call) => call.method === 'PUT')).toBe(false);
  });

  it('unsubscribes this browser and tells the server', async () => {
    mockServer({ telegram_bot: null, vapid_public_key: vapid });
    const push = stubPush();
    setup();
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Включить на этом устройстве',
      }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Отключить' }),
    );
    await waitFor(() => {
      expect(calls).toContainEqual(
        expect.objectContaining({
          method: 'DELETE',
          path: '/me/reminders/push',
          body: { endpoint: 'https://push.example.test/device-1' },
        }),
      );
    });
    await waitFor(() => {
      expect(push.subscription.unsubscribe).toHaveBeenCalled();
    });
    expect(await screen.findByText('Не включено')).toBeInTheDocument();
  });
});
