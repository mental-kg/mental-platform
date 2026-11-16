import { expect, it } from 'vitest';
import { subscriptionSchema, tariffsSchema, type Subscription } from './schema';
import { formatEndsOn, subscriptionTone } from './status';

const trial: Subscription = {
  plan: 'trial',
  status: 'trialing',
  source: 'trial',
  isActive: true,
  isTrial: true,
  trialUsed: true,
  trialEndsAt: '2026-11-20T04:00:00Z',
  periodStart: '2026-11-13T04:00:00Z',
  periodEnd: '2026-11-20T04:00:00Z',
  periodEndsOn: '2026-11-20',
  daysLeft: 5,
  secondsLeft: 432_000,
  enforced: true,
  actions: [
    { code: 'subscribe', available: false, reason: 'payments_unavailable' },
  ],
  serverNow: '2026-11-15T04:00:00Z',
};

it('validates dates, countdown, status and payment availability', () => {
  expect(subscriptionSchema.parse(trial)).toEqual(trial);
  expect(subscriptionSchema.safeParse({ ...trial, daysLeft: -1 }).success).toBe(
    false,
  );
  expect(
    subscriptionSchema.safeParse({ ...trial, periodEndsOn: '20.11.2026' })
      .success,
  ).toBe(false);
  expect(
    subscriptionSchema.safeParse({ ...trial, status: 'pending' }).success,
  ).toBe(false);
  expect(formatEndsOn(trial.periodEndsOn)).toBe('до 20 ноября');
});

it.each([
  [{}, 'trial'],
  [{ daysLeft: 2 }, 'trial-ending'],
  [{ isTrial: false, status: 'active' }, 'premium'],
  [{ isActive: false, status: 'expired' }, 'expired'],
  [{ isActive: false, status: 'canceled' }, 'expired'],
  [{ isActive: false, status: 'none' }, 'none'],
] satisfies [Partial<Subscription>, string][])(
  'selects the subscription state for %j',
  (patch, tone) => {
    expect(subscriptionTone({ ...trial, ...patch })).toBe(tone);
  },
);

it.each(['3000.00', 3000])('normalizes price %s from the API', (price_kgs) => {
  const { items } = tariffsSchema.parse({
    items: [
      {
        code: 'monthly',
        title: 'На месяц',
        duration_days: 30,
        price_kgs,
        version: 1,
        effective_from: trial.serverNow,
      },
    ],
  });
  expect(items[0]?.price_kgs).toBe(3000);
});

it('hides promo controls when an older tariff response omits the flag', () => {
  expect(tariffsSchema.parse({ items: [] }).promo_enabled).toBe(false);
  expect(
    tariffsSchema.parse({ items: [], promo_enabled: false }).promo_enabled,
  ).toBe(false);
  expect(
    tariffsSchema.parse({ items: [], promo_enabled: true }).promo_enabled,
  ).toBe(true);
});
