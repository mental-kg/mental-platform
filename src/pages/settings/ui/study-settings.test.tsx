import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudySettings } from './study-settings';

const settings = {
  language: 'ru',
  daily_goal_minutes: 15,
  reminders: false,
  reminder_time: '19:00',
  weekly_report: false,
  new_courses: false,
  sound: true,
  updated_at: null,
};
const patches: unknown[] = [];

function serve() {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const json = (value: unknown) =>
        Promise.resolve(new Response(JSON.stringify(value), { status: 200 }));
      if (url.endsWith('/me/settings')) {
        if (init?.method === 'PATCH') {
          const changes: unknown =
            typeof init.body === 'string' ? JSON.parse(init.body) : {};
          patches.push(changes);
          return json({ ...settings, ...(changes as object) });
        }
        return json(settings);
      }
      if (url.endsWith('/reminders/config'))
        return json({
          telegram_bot: 'mental_notify_bot',
          vapid_public_key: null,
        });
      return json({
        telegram_linked: false,
        push_devices: 0,
        reminders: false,
        reminder_time: '19:00',
      });
    }),
  );
}

afterEach(() => {
  patches.length = 0;
  vi.unstubAllGlobals();
});

describe('StudySettings reminders', () => {
  it('shows the reminder switch, the Bishkek time and the channels', async () => {
    serve();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StudySettings />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole(
        'checkbox',
        { name: 'Напоминание о занятии' },
        { timeout: 5000 },
      ),
    ).not.toBeChecked();
    expect(screen.getByLabelText('Время напоминания')).toBeDisabled();
    expect(screen.getByText('Время указано по Бишкеку.')).toBeVisible();
    expect(
      await screen.findByRole('heading', { name: 'Куда напоминать' }),
    ).toBeVisible();
    expect(
      await screen.findByRole('button', { name: 'Подключить' }),
    ).toBeVisible();
  });

  it('saves the reminder switch', async () => {
    serve();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StudySettings />
      </QueryClientProvider>,
    );
    await userEvent.click(
      await screen.findByRole(
        'checkbox',
        { name: 'Напоминание о занятии' },
        { timeout: 5000 },
      ),
    );
    await waitFor(() => {
      expect(patches).toEqual([{ reminders: true }]);
    });
    expect(screen.getByLabelText('Время напоминания')).toBeEnabled();
  });
});
