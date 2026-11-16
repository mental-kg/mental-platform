import { test, expect } from '@playwright/test';
import { z } from 'zod';
const batchSchema = z.object({
  visitor_id: z.uuid(),
  errors: z.array(
    z.object({
      message: z.string(),
      stack: z.string(),
      url: z.string(),
      release: z.string().regex(/^[a-f0-9]{40}$/),
    }),
  ),
});
test('production captures and sanitizes duplicate global errors on pagehide', async ({
  page,
}) => {
  const batches: z.infer<typeof batchSchema>[] = [];
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({ status: 401, json: { error: { code: 'unauthorized' } } }),
  );
  await page.route('**/api/v1/client-errors', async (route) => {
    const body: unknown = route.request().postDataJSON();
    const parsed = batchSchema.parse(body);
    batches.push(parsed);
    await route.fulfill({
      status: 202,
      json: { accepted: parsed.errors.length },
    });
  });
  await page.goto('/login?token=private#hidden');
  await expect(page.getByRole('heading', { name: /Войти/ })).toBeVisible();
  await page.evaluate(() => {
    const error = new Error(
      'Contact test@example.invalid +996 (555) 123-456 token=private-value',
    );
    window.dispatchEvent(new ErrorEvent('error', { error }));
    window.dispatchEvent(new ErrorEvent('error', { error }));
    window.dispatchEvent(
      new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.resolve(),
        reason: new Error('Promise failed'),
      }),
    );
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
  });
  await expect.poll(() => batches.length).toBe(1);
  expect(batches[0]?.errors).toHaveLength(2);
  expect(batches[0]?.errors[0]?.message).toBe(
    'Contact [email] [phone] [secret]',
  );
  expect(batches[0]?.errors[0]?.url).toBe('http://127.0.0.1:4275/login');
  expect(JSON.stringify(batches)).not.toMatch(
    /private-value|test@example|555|token=private|#hidden/,
  );
});

test('real HTTP failures include the route once without submitted credentials', async ({
  page,
}) => {
  const batches: z.infer<typeof batchSchema>[] = [];
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({ status: 401, json: { error: { code: 'unauthorized' } } }),
  );
  await page.route('**/api/v1/auth/login', (route) =>
    route.fulfill({ status: 500, body: 'private server details' }),
  );
  await page.route('**/api/v1/client-errors', async (route) => {
    const body: unknown = route.request().postDataJSON();
    batches.push(batchSchema.parse(body));
    await route.fulfill({ status: 202, json: { accepted: 1 } });
  });
  await page.goto('/login?token=private');
  await page.getByRole('button', { name: 'По почте', exact: true }).click();
  await page.getByLabel('Электронная почта').fill('learner@example.invalid');
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.getByLabel('Пароль', { exact: true }).fill('private-password');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(
      page.getByText('Не удалось войти', { exact: true }),
    ).toBeVisible();
  }
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide')),
  );
  await expect.poll(() => batches.length).toBe(1);
  expect(batches[0]?.errors).toHaveLength(1);
  expect(batches[0]?.errors[0]).toMatchObject({
    message: 'HTTP 500 POST /auth/login',
    stack: '',
  });
  expect(JSON.stringify(batches)).not.toMatch(
    /learner|private|password|server details/,
  );
});
