export const serviceWorkerPath = 'reminders-sw.js';

/** applicationServerKey for pushManager.subscribe: base64url -> bytes. */
export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const body = value.trim();
  const base64 = body
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(body.length / 4) * 4, '=');
  const raw = atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export type PushSupport =
  'ready' | 'denied' | 'unsupported' | 'unsupported-ios';

export interface PushEnvironment {
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
  permission: NotificationPermission | undefined;
  ios: boolean;
}

export function detectPushSupport(env: PushEnvironment): PushSupport {
  if (!env.serviceWorker || !env.pushManager || !env.notification)
    return env.ios ? 'unsupported-ios' : 'unsupported';
  return env.permission === 'denied' ? 'denied' : 'ready';
}

export function readPushEnvironment(): PushEnvironment {
  const ua = navigator.userAgent;
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  return {
    serviceWorker: 'serviceWorker' in navigator,
    pushManager: 'PushManager' in window,
    notification: 'Notification' in window,
    permission: 'Notification' in window ? Notification.permission : undefined,
    ios: /iPhone|iPad|iPod/.test(ua) || touchMac,
  };
}

export type BrowserChannel =
  'hidden' | 'unsupported' | 'unsupported-ios' | 'denied' | 'off' | 'on';

/** What the settings block shows for the browser channel. */
export function browserChannelView(input: {
  vapidKey: string | null | undefined;
  support: PushSupport;
  subscribed: boolean;
}): BrowserChannel {
  if (!input.vapidKey) return 'hidden';
  if (input.support === 'unsupported' || input.support === 'unsupported-ios')
    return input.support;
  if (input.support === 'denied') return 'denied';
  return input.subscribed ? 'on' : 'off';
}

export type TelegramChannel = 'hidden' | 'off' | 'on';

export function telegramChannelView(input: {
  bot: string | null | undefined;
  linked: boolean;
}): TelegramChannel {
  if (!input.bot) return input.linked ? 'on' : 'hidden';
  return input.linked ? 'on' : 'off';
}

/** Whether to nudge the student to pick a reminder channel. */
export function shouldOfferReminders(input: {
  remindersOn: boolean;
  telegramLinked: boolean;
  pushDevices: number;
  telegramBot: string | null | undefined;
  vapidKey: string | null | undefined;
}): boolean {
  return (
    input.remindersOn &&
    !input.telegramLinked &&
    input.pushDevices === 0 &&
    Boolean(input.telegramBot || input.vapidKey)
  );
}
