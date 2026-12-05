import { describe, expect, it } from 'vitest';
import {
  browserChannelView,
  detectPushSupport,
  shouldOfferReminders,
  telegramChannelView,
  urlBase64ToUint8Array,
  type PushEnvironment,
} from './push';

const modern: PushEnvironment = {
  serviceWorker: true,
  pushManager: true,
  notification: true,
  permission: 'default',
  ios: false,
};

describe('urlBase64ToUint8Array', () => {
  it('decodes base64url without padding', () => {
    expect(Array.from(urlBase64ToUint8Array('SGVsbG8'))).toEqual([
      72, 101, 108, 108, 111,
    ]);
  });
  it('maps the url alphabet (- and _) to the standard one', () => {
    // 0xfb 0xff 0xbf in standard base64 is "+/+/", in base64url "-_-_"
    expect(Array.from(urlBase64ToUint8Array('-_-_'))).toEqual([
      0xfb, 0xff, 0xbf,
    ]);
  });
  it('decodes a 65-byte VAPID key shape', () => {
    const bytes = Uint8Array.from({ length: 65 }, (_, index) => index * 3);
    const encoded = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(Array.from(urlBase64ToUint8Array(encoded))).toEqual(
      Array.from(bytes),
    );
  });
});

describe('detectPushSupport', () => {
  it('is ready when everything exists and permission is not denied', () => {
    expect(detectPushSupport(modern)).toBe('ready');
    expect(detectPushSupport({ ...modern, permission: 'granted' })).toBe(
      'ready',
    );
  });
  it('reports denied permission', () => {
    expect(detectPushSupport({ ...modern, permission: 'denied' })).toBe(
      'denied',
    );
  });
  it('reports unsupported browsers', () => {
    expect(detectPushSupport({ ...modern, pushManager: false })).toBe(
      'unsupported',
    );
    expect(detectPushSupport({ ...modern, serviceWorker: false })).toBe(
      'unsupported',
    );
    expect(detectPushSupport({ ...modern, notification: false })).toBe(
      'unsupported',
    );
  });
  it('separates iPhone Safari without a home-screen app', () => {
    expect(
      detectPushSupport({ ...modern, pushManager: false, ios: true }),
    ).toBe('unsupported-ios');
    expect(detectPushSupport({ ...modern, ios: true })).toBe('ready');
  });
});

describe('browserChannelView', () => {
  const base = { vapidKey: 'key', support: 'ready' as const };
  it('hides the option when the channel is off on the server', () => {
    expect(
      browserChannelView({ ...base, vapidKey: null, subscribed: false }),
    ).toBe('hidden');
    expect(
      browserChannelView({ ...base, vapidKey: undefined, subscribed: true }),
    ).toBe('hidden');
  });
  it('shows on/off by subscription', () => {
    expect(browserChannelView({ ...base, subscribed: true })).toBe('on');
    expect(browserChannelView({ ...base, subscribed: false })).toBe('off');
  });
  it('explains unsupported and denied states', () => {
    expect(
      browserChannelView({ ...base, support: 'denied', subscribed: false }),
    ).toBe('denied');
    expect(
      browserChannelView({
        ...base,
        support: 'unsupported-ios',
        subscribed: false,
      }),
    ).toBe('unsupported-ios');
    expect(
      browserChannelView({
        ...base,
        support: 'unsupported',
        subscribed: false,
      }),
    ).toBe('unsupported');
  });
});

describe('telegramChannelView', () => {
  it('hides when the bot is not configured', () => {
    expect(telegramChannelView({ bot: null, linked: false })).toBe('hidden');
  });
  it('keeps an existing link visible even if the bot is switched off', () => {
    expect(telegramChannelView({ bot: null, linked: true })).toBe('on');
  });
  it('shows on/off', () => {
    expect(telegramChannelView({ bot: 'bot', linked: true })).toBe('on');
    expect(telegramChannelView({ bot: 'bot', linked: false })).toBe('off');
  });
});

describe('shouldOfferReminders', () => {
  const base = {
    remindersOn: true,
    telegramLinked: false,
    pushDevices: 0,
    telegramBot: 'bot',
    vapidKey: 'key',
  };
  it('offers when reminders are on and nothing is connected', () => {
    expect(shouldOfferReminders(base)).toBe(true);
  });
  it('stays quiet when reminders are off or a channel exists', () => {
    expect(shouldOfferReminders({ ...base, remindersOn: false })).toBe(false);
    expect(shouldOfferReminders({ ...base, telegramLinked: true })).toBe(false);
    expect(shouldOfferReminders({ ...base, pushDevices: 1 })).toBe(false);
  });
  it('stays quiet when no channel is available on the server', () => {
    expect(
      shouldOfferReminders({ ...base, telegramBot: null, vapidKey: null }),
    ).toBe(false);
    expect(shouldOfferReminders({ ...base, telegramBot: null })).toBe(true);
  });
});
