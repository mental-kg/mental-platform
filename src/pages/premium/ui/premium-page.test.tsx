import {
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionKey } from '@/entities/session';
import { openPaymentPage } from '../model/open-payment';
import { PremiumPage } from './premium-page';

// Запас для загруженной машины CI: тесты не проверяют скорость.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));
vi.mock('../model/open-payment', () => ({
  isPhone: () => false,
  openPaymentPage: vi.fn(),
}));

const orderId = '0b6f1f0e-6a43-4d4e-9d0b-3c2f8a1e7d55';
const payUrl = 'https://pay.example.test/order';
const now = '2026-12-01T15:00:00Z';
const subscription = {
  plan: 'trial',
  status: 'trialing',
  source: 'trial',
  isActive: true,
  isTrial: true,
  trialUsed: true,
  trialEndsAt: '2026-12-05T04:00:00Z',
  periodStart: '2026-11-28T04:00:00Z',
  periodEnd: '2026-12-05T04:00:00Z',
  periodEndsOn: '2026-12-05',
  daysLeft: 4,
  secondsLeft: 345_600,
  enforced: true,
  actions: [{ code: 'subscribe', available: true, reason: null }],
  serverNow: now,
};
const paidSubscription = {
  ...subscription,
  plan: 'pro',
  status: 'active',
  source: 'payment',
  isTrial: false,
  periodEndsOn: '2027-01-04',
  actions: [{ code: 'renew', available: true, reason: null }],
};
const order = {
  orderId,
  status: 'created',
  tariff: 'pro',
  tariffTitle: 'Pro',
  durationDays: 30,
  baseAmountKgs: '3000.00',
  amountKgs: '2700.00',
  promoCodes: ['SPRING10'],
  paymentUrl: payUrl,
  expiresAt: '2026-12-01T15:15:00Z',
  paidAt: null,
  serverNow: now,
};
const tariffs = {
  promo_enabled: true,
  items: [
    {
      code: 'pro',
      title: 'Pro',
      duration_days: 30,
      price_kgs: '3000.00',
      version: 1,
      effective_from: now,
    },
  ],
};
const quote = {
  base_price: '3000.00',
  final_price: '2700.00',
  discount_amount: '300.00',
  applied_pct: '10',
  cap_pct: '40',
  capped: false,
  applied: [{ code: 'SPRING10', discount_pct: '10' }],
};

interface Reply {
  status?: number;
  body: unknown;
}
let replies: {
  subscription: () => Reply;
  checkout: () => Reply | Promise<Reply>;
  order: () => Reply;
};
let calls: { url: string; method: string; body: unknown }[];

const checkouts = () =>
  calls.filter((call) => call.url.endsWith('/subscription/checkout'));
const failure = (status: number, code: string): Reply => ({
  status,
  body: { error: { code } },
});

beforeEach(() => {
  calls = [];
  replies = {
    subscription: () => ({ body: subscription }),
    checkout: () => ({ status: 201, body: order }),
    order: () => ({ body: order }),
  };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const method = init.method ?? 'GET';
    calls.push({
      url,
      method,
      body:
        typeof init.body === 'string'
          ? (JSON.parse(init.body) as unknown)
          : undefined,
    });
    const reply = url.endsWith('/subscription/checkout')
      ? await replies.checkout()
      : url.includes('/subscription/orders/')
        ? replies.order()
        : url.endsWith('/subscription')
          ? replies.subscription()
          : url.endsWith('/tariffs')
            ? { body: tariffs }
            : url.endsWith('/promo/quote')
              ? { body: quote }
              : failure(404, 'not_found');
    return new Response(JSON.stringify(reply.body), {
      status: reply.status ?? 200,
    });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

function Harness({ initial }: { initial: string | undefined }) {
  const [id, setId] = useState(initial);
  return <PremiumPage orderId={id} onOrder={setId} />;
}

function open(initial?: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(sessionKey, { name: 'Ученик' });
  render(
    <QueryClientProvider client={client}>
      <Harness initial={initial} />
    </QueryClientProvider>,
  );
  return client;
}

const payButton = () => screen.findByRole('button', { name: /Оплатить/ });

describe('checkout', () => {
  it('sends the applied promo code once on a double click', async () => {
    let release: (reply: Reply) => void = () => {};
    replies.checkout = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    open();
    await payButton();
    fireEvent.click(screen.getByRole('button', { name: 'Есть промокод?' }));
    fireEvent.change(screen.getByLabelText('Промокод'), {
      target: { value: ' SPRING10 ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Применить' }));
    await screen.findByText('Скидка по этому коду — 10%');
    const pay = await payButton();
    fireEvent.click(pay);
    fireEvent.click(pay);
    await waitFor(() => {
      expect(checkouts()).toHaveLength(1);
    });
    expect(checkouts()[0]).toMatchObject({
      method: 'POST',
      body: { tariff: 'pro', promo_codes: ['SPRING10'] },
    });
    release({ status: 201, body: order });
    expect(
      await screen.findByRole('heading', { name: 'Проверяем оплату' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Перейти к оплате' }),
    ).toHaveAttribute('href', payUrl);
    expect(
      screen.getByRole('link', { name: 'Перейти к оплате' }),
    ).toHaveAttribute('target', '_blank');
    await waitFor(() => {
      expect(openPaymentPage).toHaveBeenCalledExactlyOnceWith(payUrl);
    });
    expect(checkouts()).toHaveLength(1);
    expect(screen.queryByText(/скоро появится/)).toBeNull();
  });

  it('sends no promo code when none was applied', async () => {
    open();
    fireEvent.click(await payButton());
    await waitFor(() => {
      expect(checkouts()[0]?.body).toEqual({ tariff: 'pro', promo_codes: [] });
    });
  });

  it.each([
    [422, 'promo_invalid', /Промокод больше не действует/],
    [422, 'promo_duplicate', /Промокод указан дважды/],
    [422, 'invalid_input', /недопустимые символы/],
    [422, 'order_free', /Скидка 100%/],
    [422, 'subscription_plan_unknown', /тариф больше не действует/],
    [502, 'payment_provider_error', /Платёжный сервис не ответил/],
    [503, 'payments_unavailable', /оплата сейчас отключена/],
    [429, 'rate_limited', /Слишком много попыток/],
    [401, 'unauthorized', /Сессия истекла/],
    [500, 'internal_error', /Не удалось создать платёж/],
  ])('explains %s %s and allows a retry', async (status, code, text) => {
    replies.checkout = () => failure(status, code);
    open();
    const pay = await payButton();
    fireEvent.click(pay);
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(openPaymentPage).not.toHaveBeenCalled();
    fireEvent.click(await payButton());
    await waitFor(() => {
      expect(checkouts()).toHaveLength(2);
    });
  });

  it('offers to sign in again after 401', async () => {
    replies.checkout = () => failure(401, 'unauthorized');
    const client = open();
    fireEvent.click(await payButton());
    fireEvent.click(await screen.findByRole('button', { name: 'Войти снова' }));
    expect(client.getQueryData(sessionKey)).toBeNull();
  });

  it.each([
    ['trial', subscription],
    [
      'expired',
      { ...subscription, status: 'expired', isActive: false, daysLeft: 0 },
    ],
  ])('enables the button for a %s student', async (_, state) => {
    replies.subscription = () => ({ body: state });
    open();
    expect(await payButton()).toBeEnabled();
  });

  it('enables renewal for a paid student', async () => {
    replies.subscription = () => ({ body: paidSubscription });
    open();
    expect(
      await screen.findByRole('button', { name: /Продлить за/ }),
    ).toBeEnabled();
  });

  it('keeps the purchased tariff selected and named on renewal', async () => {
    tariffs.items.unshift({
      code: 'premium',
      title: 'Premium',
      duration_days: 30,
      price_kgs: '7500.00',
      version: 1,
      effective_from: now,
    });
    try {
      replies.subscription = () => ({ body: paidSubscription });
      open();
      expect(await screen.findByRole('radio', { name: /Pro/ })).toBeChecked();
      expect(
        screen.getByRole('button', { name: /Продлить за 3/ }),
      ).toBeEnabled();
      expect(screen.getByRole('heading', { name: 'У вас Pro' })).toBeVisible();
      expect(screen.queryByText(/У вас Premium/)).toBeNull();
    } finally {
      tariffs.items.shift();
    }
  });
});

describe('order from the address', () => {
  it('shows the amount, polls and opens access once paid', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let paid = false;
    replies.order = () => ({
      body: paid
        ? { ...order, status: 'paid', paymentUrl: null, paidAt: now }
        : order,
    });
    replies.subscription = () => ({
      body: paid ? paidSubscription : subscription,
    });
    open(orderId);
    expect(
      await screen.findByRole('heading', { name: 'Проверяем оплату' }),
    ).toBeVisible();
    expect(
      await screen.findByText('3 000 сом', { selector: 'del' }),
    ).toBeVisible();
    paid = true;
    await vi.advanceTimersByTimeAsync(3100);
    expect(
      await screen.findByRole('heading', { name: 'Оплата прошла' }),
    ).toBeVisible();
    expect(
      await screen.findByText('Подписка открыта до 4 января.'),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'У вас Pro' })).toBeVisible();
    const reads = calls.filter((call) => call.url.includes('/orders/')).length;
    await vi.advanceTimersByTimeAsync(9000);
    expect(calls.filter((call) => call.url.includes('/orders/'))).toHaveLength(
      reads,
    );
  });

  it('keeps checking an expired order, then stops with the support text', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    replies.order = () => ({
      body: {
        ...order,
        status: 'expired',
        paymentUrl: null,
        serverNow: '2026-12-01T15:15:10Z',
      },
    });
    open(orderId);
    expect(
      await screen.findByRole('heading', { name: 'Время на оплату вышло' }),
    ).toBeVisible();
    expect(screen.getByText(/не платите повторно/)).toBeVisible();
    await vi.advanceTimersByTimeAsync(141_000);
    expect(
      await screen.findByText(/доступ откроется автоматически/),
    ).toBeVisible();
    const reads = calls.filter((call) => call.url.includes('/orders/')).length;
    expect(reads).toBeGreaterThan(1);
    await vi.advanceTimersByTimeAsync(9000);
    expect(calls.filter((call) => call.url.includes('/orders/'))).toHaveLength(
      reads,
    );
  });

  it('does not poll an old order again and again', async () => {
    replies.order = () => ({
      body: {
        ...order,
        status: 'expired',
        paymentUrl: null,
        serverNow: '2026-12-01T16:00:00Z',
      },
    });
    open(orderId);
    expect(
      await screen.findByText(/доступ откроется автоматически/),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Проверить ещё раз' }),
    ).toBeVisible();
  });

  it.each([
    ['expired', 'Время на оплату вышло'],
    ['canceled', 'Не удалось создать платёж'],
  ])('creates a new order after %s', async (status, heading) => {
    const next = {
      ...order,
      orderId: '5c0c7d1e-2b4f-4a8e-9f21-7a1d6c3b9e02',
    };
    replies.order = () => ({
      body: calls.at(-1)?.url.includes(next.orderId)
        ? next
        : { ...order, status, paymentUrl: null },
    });
    replies.checkout = () => ({ status: 201, body: next });
    open(orderId);
    await screen.findByRole('heading', { name: heading });
    fireEvent.click(screen.getByRole('button', { name: 'Оформить заново' }));
    expect(
      await screen.findByRole('link', { name: 'Перейти к оплате' }),
    ).toBeVisible();
    expect(checkouts()[0]?.body).toEqual({
      tariff: 'pro',
      promo_codes: ['SPRING10'],
    });
  });

  it('explains an unknown order', async () => {
    replies.order = () => failure(404, 'order_not_found');
    open(orderId);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Заказ не найден',
    );
  });
});
