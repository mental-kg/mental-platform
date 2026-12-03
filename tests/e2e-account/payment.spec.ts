import { expect, test, type Page } from '@playwright/test';
import {
  expired,
  paid,
  rolloutBackend,
  rolloutProfile,
  trial,
} from '../fixtures/account-rollout';

const orderId = '0b6f1f0e-6a43-4d4e-9d0b-3c2f8a1e7d55';
const payUrl = 'https://pay.example.test/order';
const order = {
  orderId,
  status: 'created',
  tariff: 'monthly',
  tariffTitle: 'На месяц',
  durationDays: 30,
  baseAmountKgs: '3000.00',
  amountKgs: '3000.00',
  promoCodes: [],
  paymentUrl: payUrl,
  expiresAt: '2026-11-15T12:00:00Z',
  paidAt: null,
  serverNow: '2026-11-15T11:45:00Z',
};
const subscribe = [
  { code: 'subscribe' as const, available: true, reason: null },
];

/** Заказы и подписка подменяются, настоящих платежей тест не создаёт. */
async function payments(page: Page, subscription = trial) {
  await rolloutBackend(page);
  const state = { paid: false, checkouts: [] as unknown[], reads: 0 };
  await page.route('**/auth-api/subscription', (route) =>
    route.fulfill({
      json: state.paid
        ? {
            ...paid,
            source: 'payment',
            actions: [{ code: 'renew', available: true, reason: null }],
          }
        : { ...subscription, actions: subscribe },
    }),
  );
  await page.route('**/auth-api/subscription/checkout', async (route) => {
    state.checkouts.push(route.request().postDataJSON() as unknown);
    await route.fulfill({ status: 201, json: order });
  });
  await page.route('**/auth-api/subscription/orders/*', async (route) => {
    state.reads++;
    await route.fulfill({
      json: state.paid ? { ...order, status: 'paid', paymentUrl: null } : order,
    });
  });
  await page.context().route('https://pay.example.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>pay</title><h1>QR</h1>',
    }),
  );
  return state;
}

test('pay opens the payment page and the return address confirms access', async ({
  page,
  isMobile,
}) => {
  const state = await payments(page);
  await page.goto('/premium');
  const pay = page.getByRole('button', { name: /Оплатить/ });
  await expect(pay).toBeEnabled();
  await expect(page.getByText(/скоро появится/)).toHaveCount(0);
  if (isMobile) {
    await pay.click();
    await page.waitForURL(payUrl);
    // Назад со страницы оплаты: номер заказа остался в адресе.
    await page.goBack();
    await expect(page).toHaveURL('/premium?order=' + orderId);
  } else {
    const popup = page.context().waitForEvent('page');
    await pay.click();
    const tab = await popup;
    await tab.waitForURL(payUrl);
    await tab.close();
    await expect(page).toHaveURL('/premium?order=' + orderId);
    await expect(
      page.getByRole('link', { name: 'Перейти к оплате' }),
    ).toHaveAttribute('target', '_blank');
  }
  expect(state.checkouts).toEqual([{ tariff: 'monthly', promo_codes: [] }]);
  const heading = page.getByRole('heading', { name: 'Проверяем оплату' });
  await expect(heading).toBeInViewport();
  await expect(
    page.getByRole('link', { name: 'Перейти к оплате' }),
  ).toHaveAttribute('href', payUrl);
  await page.reload();
  await expect(heading).toBeVisible();
  state.paid = true;
  // Статус приходит со следующим опросом; запас для загруженной машины CI.
  await expect(
    page.getByRole('heading', { name: 'Оплата прошла' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'У вас Premium' }),
  ).toBeVisible({ timeout: 20_000 });
  expect(state.checkouts).toHaveLength(1);
});

test('an expired student with enforced access can pay', async ({ page }) => {
  await payments(page, { ...expired, enforced: true });
  await page.goto('/premium');
  await expect(page.getByRole('button', { name: /Оплатить/ })).toBeEnabled();
});

test('the return address keeps the order through sign in', async ({ page }) => {
  await payments(page);
  let signedIn = false;
  await page.route('**/auth-api/me', (route) =>
    route.fulfill(
      signedIn
        ? { json: rolloutProfile }
        : { status: 401, json: { error: { code: 'unauthorized' } } },
    ),
  );
  await page.route('**/auth-api/auth/login', async (route) => {
    signedIn = true;
    await route.fulfill({ json: rolloutProfile });
  });
  await page.goto('/premium?order=' + orderId);
  await expect(page).toHaveURL(/\/login\?/);
  expect(new URL(page.url()).searchParams.get('redirect')).toBe(
    '/premium?order=' + orderId,
  );
  await page.getByLabel('Номер телефона').fill('+996 (706) 12-34-56');
  await page.getByLabel('Пароль', { exact: true }).fill('MyStudyKey35');
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page).toHaveURL('/premium?order=' + orderId);
  await expect(
    page.getByRole('heading', { name: 'Проверяем оплату' }),
  ).toBeVisible();
});

test('the order panel and its errors fit a narrow screen', async ({ page }) => {
  await payments(page);
  await page.route('**/auth-api/subscription/checkout', (route) =>
    route.fulfill({
      status: 502,
      json: { error: { code: 'payment_provider_error' } },
    }),
  );
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/premium?order=' + orderId);
    await page.getByRole('button', { name: /Оплатить/ }).click();
    await expect(page.getByRole('alert')).toContainText(
      'Платёжный сервис не ответил',
    );
    await expect(
      page.getByRole('link', { name: 'Перейти к оплате' }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThan(1);
  }
});
