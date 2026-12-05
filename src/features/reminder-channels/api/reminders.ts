import { useEffect, useRef } from 'react';
import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { z } from 'zod';
import { env } from '@/shared/config';
import { request } from '@/shared/api';
import { preferencesOptions } from '@/entities/preference';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
const configKey = ['reminders-config'] as const;
const statusKey = ['reminders-status'] as const;

const configSchema = z.object({
  telegram_bot: z.string().min(1).nullable(),
  vapid_public_key: z.string().min(1).nullable(),
});
const statusSchema = z.object({
  telegram_linked: z.boolean(),
  push_devices: z.number().int().min(0),
  reminders: z.boolean(),
  reminder_time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
});
const linkSchema = z.object({
  url: z.url({ protocol: /^https$/, hostname: /^t\.me$/ }).max(500),
  expires_at: z.string().optional(),
});
const subscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({
    p256dh: z.string().min(1).max(500),
    auth: z.string().min(1).max(500),
  }),
});
const emptySchema = z.unknown();

export type RemindersConfig = z.infer<typeof configSchema>;
export type RemindersStatus = z.infer<typeof statusSchema>;
export type PushSubscriptionBody = z.infer<typeof subscriptionSchema>;

export const remindersConfigOptions = () =>
  queryOptions({
    queryKey: configKey,
    queryFn: ({ signal }) =>
      request('/reminders/config', configSchema, { ...transport, signal }),
    staleTime: 10 * 60_000,
    retry: false,
  });

/** Status is refetched whenever the tab regains focus (e.g. back from Telegram). */
export const remindersStatusOptions = () =>
  queryOptions({
    queryKey: statusKey,
    queryFn: ({ signal }) =>
      request('/me/reminders', statusSchema, { ...transport, signal }),
    staleTime: 0,
    refetchOnWindowFocus: 'always',
    retry: false,
  });

function useRefreshStatus() {
  const client = useQueryClient();
  // Подключение канала включает напоминания на сервере: переключатель в настройках тоже обновляем.
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: statusKey }),
      client.invalidateQueries({ queryKey: preferencesOptions().queryKey }),
    ]);
}

export function useLinkTelegram() {
  return useMutation({
    mutationFn: () =>
      request('/me/reminders/telegram/link', linkSchema, {
        ...transport,
        method: 'POST',
        body: {},
        signal: new AbortController().signal,
      }),
  });
}

export function useUnlinkTelegram() {
  const refresh = useRefreshStatus();
  return useMutation({
    mutationFn: () =>
      request('/me/reminders/telegram', emptySchema, {
        ...transport,
        method: 'DELETE',
        signal: new AbortController().signal,
      }),
    onSettled: refresh,
  });
}

export function savePushSubscription(subscription: unknown) {
  return request('/me/reminders/push', emptySchema, {
    ...transport,
    method: 'PUT',
    body: subscriptionSchema.parse(subscription),
    signal: new AbortController().signal,
  });
}

export function removePushSubscription(endpoint: string) {
  return request('/me/reminders/push', emptySchema, {
    ...transport,
    method: 'DELETE',
    body: { endpoint },
    signal: new AbortController().signal,
  });
}

export function useRefreshReminders() {
  return useRefreshStatus();
}

/** Сервер включает напоминания, когда подключён новый канал: обновить переключатель в настройках. */
export function useSyncPreferencesOnNewChannel(channels: number | undefined) {
  const client = useQueryClient();
  const previous = useRef(channels);
  useEffect(() => {
    if (
      channels !== undefined &&
      previous.current !== undefined &&
      channels > previous.current
    )
      void client.invalidateQueries({
        queryKey: preferencesOptions().queryKey,
      });
    previous.current = channels;
  }, [channels, client]);
}
