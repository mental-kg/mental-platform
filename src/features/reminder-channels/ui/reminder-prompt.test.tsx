import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReminderPrompt } from './reminder-prompt';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    hash,
    children,
  }: {
    to: string;
    hash?: string;
    children: ReactNode;
  }) => <a href={`${to}#${hash ?? ''}`}>{children}</a>,
}));

function serve(status: object, config: object) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(url.endsWith('/reminders/config') ? config : status),
          { status: 200 },
        ),
      ),
    ),
  );
}
const channels = { telegram_bot: 'bot', vapid_public_key: 'key' };
const idle = {
  telegram_linked: false,
  push_devices: 0,
  reminders: true,
  reminder_time: '19:00',
};

function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReminderPrompt />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ReminderPrompt', () => {
  it('links to the study settings when no channel is connected', async () => {
    serve(idle, channels);
    setup();
    expect(await screen.findByText('Подключи напоминания')).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Telegram или браузер/ }),
    ).toHaveAttribute('href', '/settings#study');
  });

  it('is hidden once a channel is connected', async () => {
    serve({ ...idle, telegram_linked: true }, channels);
    setup();
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText('Подключи напоминания')).not.toBeInTheDocument();
  });

  it('is hidden when reminders are off', async () => {
    serve({ ...idle, reminders: false }, channels);
    setup();
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText('Подключи напоминания')).not.toBeInTheDocument();
  });

  it('remembers the dismissal', async () => {
    serve(idle, channels);
    setup();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Скрыть напоминание' }),
    );
    expect(screen.queryByText('Подключи напоминания')).not.toBeInTheDocument();
    expect(localStorage.getItem('mental:reminders-prompt-dismissed')).toBe('1');
  });

  it('stays hidden after a reload once dismissed', async () => {
    localStorage.setItem('mental:reminders-prompt-dismissed', '1');
    serve(idle, channels);
    setup();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText('Подключи напоминания')).not.toBeInTheDocument();
  });
});
