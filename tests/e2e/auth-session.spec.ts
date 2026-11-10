import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  await context.clearCookies({ name: 'mental_auth_demo' });
});

test('protected deep link survives sign-in and reload; logout closes access', async ({
  page,
}) => {
  await page.goto('/assignments?item=math-lesson-2');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await page
    .getByRole('textbox', { name: 'Номер телефона' })
    .fill('+996706916165');
  await page.locator('input[name="password"]').fill('200x30003x');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/assignments\?item=math-lesson-2$/);
  await expect(
    page.getByRole('button', { name: 'Перейти к вопросам' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Перейти к вопросам' }),
  ).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await expect(
    page.getByRole('heading', { name: 'Войти в аккаунт' }),
  ).toBeVisible();
  const storage = await page.evaluate(() =>
    [localStorage, sessionStorage].map((store) =>
      Array.from({ length: store.length }, (_, index) => {
        const key = store.key(index);
        return key ? [key, store.getItem(key)] : null;
      }),
    ),
  );
  expect(JSON.stringify(storage)).not.toContain('200x30003x');
  // MSW maintains its own development-only cookie jar in localStorage.
  const appStorage = storage
    .flat()
    .filter((item) => item?.[0] !== '__msw-cookie-store__');
  expect(JSON.stringify(appStorage)).not.toContain('mental_auth_demo');
});

test('public exams remain accessible without an account', async ({ page }) => {
  for (const path of ['/ort', '/probniki']) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('main')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Войти в аккаунт' }),
    ).toHaveCount(0);
  }
});

test('expired session is checked on focus without showing protected content', async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: 'mental_auth_demo',
      value: 'student',
      url: 'http://127.0.0.1:4173',
    },
  ]);
  await page.goto('/settings');
  await expect(
    page.getByRole('button', { name: 'Выйти', exact: true }),
  ).toBeVisible();
  await context.clearCookies({ name: 'mental_auth_demo' });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    window.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    window.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await expect(
    page.getByRole('button', { name: 'Сохранить изменения' }),
  ).toHaveCount(0);
});

test('email login carries the guest identifier and verifies the cookie across reload', async ({
  page,
}) => {
  await page.goto('/login');
  const guestId = '4c030a38-bb76-4e2d-827a-a6d4b79789de';
  await page.evaluate((id) => {
    localStorage.setItem('mental-guest-id', id);
  }, guestId);
  await page.getByRole('button', { name: 'По почте', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Электронная почта' })
    .fill(' Student@Example.com ');
  await page.getByLabel('Пароль', { exact: true }).fill('200x30003x');
  const request = page.waitForRequest((item) =>
    item.url().endsWith('/auth/login'),
  );
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  const sent = await request;
  expect(sent.postDataJSON()).toEqual({
    email: 'student@example.com',
    password: '200x30003x',
  });
  expect(sent.headers()['x-guest-id']).toBe(guestId);
  await expect(page).toHaveURL('/');
  await page.goto('/settings');
  await expect(
    page.getByRole('button', { name: 'Выйти', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Выйти', exact: true }),
  ).toBeVisible();
});

test('an authenticated account without study access cannot mount lessons and can sign out', async ({
  page,
}) => {
  const learningRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/learning'))
      learningRequests.push(request.url());
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'По почте', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Электронная почта' })
    .fill('parent-needed@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill('200x30003x');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(
    page.getByText(
      'Для занятий нужно согласие родителя. Обратитесь в поддержку, чтобы завершить подтверждение.',
    ),
  ).toBeVisible();
  await page.goto('/assignments');
  await expect(
    page.getByRole('button', { name: 'Проверить доступ' }),
  ).toBeVisible();
  expect(learningRequests).toEqual([]);
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page).toHaveURL('/login');
});

test('Retry-After pauses login requests and enables a deliberate retry', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'По почте', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Электронная почта' })
    .fill('limited@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill('example-password');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(
    page.getByRole('button', { name: /Повторить через/ }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Войти', exact: true }),
  ).toBeEnabled({ timeout: 5000 });
  expect(await page.getByLabel('Пароль', { exact: true }).inputValue()).toBe(
    '',
  );
});
