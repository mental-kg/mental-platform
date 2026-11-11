import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  await context.clearCookies({ name: 'mental_auth_demo' });
});

test('protected page leads through registration and back with selected subjects', async ({
  page,
}) => {
  await page.goto('/homework');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await page
    .getByRole('link', { name: /Нет аккаунта\? Зарегистрироваться/ })
    .click();
  await expect(page).toHaveURL(/\/register\?redirect=/);
  await page.getByLabel('Дата рождения').fill('2008-05-01');
  await page.getByRole('button', { name: 'По почте' }).click();
  await page.getByLabel('Электронная почта').fill('new@example.com');
  await expect(page.getByRole('button', { name: 'По почте' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await page.getByLabel('Код подтверждения').fill('123456');
  await page.getByRole('button', { name: 'Подтвердить код' }).click();
  await page.getByLabel('Имя').fill('Айбек');
  await page.getByLabel('Цель подготовки').fill('Набрать 200 баллов на ОРТ');
  await page.getByLabel('Пароль', { exact: true }).fill('Strong-password-2026');
  await page.getByLabel('Математика').check();
  await page.getByLabel('Физика').check();
  await expect(
    page.getByText('Данные могут храниться за пределами Кыргызстана.'),
  ).toBeVisible();
  await page.getByLabel('Я ознакомился(-ась) с текстом согласия').check();
  const request = page.waitForRequest((item) =>
    item.url().endsWith('/auth/register/complete'),
  );
  await page.getByRole('button', { name: 'Создать аккаунт' }).click();
  const body = (await request).postDataJSON() as Record<string, unknown>;
  expect(body.subjects).toEqual(['math', 'physics']);
  expect(body.consent_version).toBe('demo-consent-1');
  await expect(page).toHaveURL('/homework');
  await page.reload();
  await expect(page).toHaveURL('/homework');
});

test('child account waits for parent code before entering study area', async ({
  page,
}) => {
  await page.goto('/register?redirect=%2Fhomework&subjects=math%2Cphysics');
  await page.getByLabel('Номер телефона').fill('+996700123456');
  await page.getByLabel('Дата рождения').fill('2015-01-01');
  const verifyRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/auth/register/verify'))
      verifyRequests.push(request.url());
  });
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await expect(page.getByRole('heading', { name: 'О себе' })).toBeVisible();
  expect(verifyRequests).toEqual([]);
  await expect(page.getByLabel('Математика')).toBeChecked();
  await expect(page.getByLabel('Физика')).toBeChecked();
  await page.getByLabel('Имя').fill('Алия');
  await page.getByLabel('Цель подготовки').fill('Подготовиться к ОРТ');
  await page.getByLabel('Пароль', { exact: true }).fill('Strong-password-2026');
  await page.getByLabel('Я ознакомился(-ась) с текстом согласия').check();
  await page.getByRole('button', { name: 'Создать аккаунт' }).click();
  await expect(
    page.getByRole('heading', { name: 'Согласие родителя' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/register/);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Согласие родителя' }),
  ).toBeVisible();
  await page.getByLabel('Телефон родителя').fill('+996700111222');
  await page.getByRole('button', { name: 'Отправить код родителю' }).click();
  await page.getByLabel('Код родителя').fill('123456');
  await page.getByLabel('Я ознакомился(-ась) с текстом согласия').check();
  await page.getByRole('button', { name: 'Подтвердить согласие' }).click();
  await expect(page).toHaveURL('/homework');
});

test('invalid subject query is ignored', async ({ page }) => {
  await page.goto(
    '/register?subjects=math,unknown&redirect=https%3A%2F%2Fevil.example',
  );
  await page.getByLabel('Дата рождения').fill('2008-05-01');
  await page.getByRole('button', { name: 'По почте' }).click();
  await page.getByLabel('Электронная почта').fill('new@example.com');
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await page.getByLabel('Код подтверждения').fill('123456');
  await page.getByRole('button', { name: 'Подтвердить код' }).click();
  await expect(page.getByLabel('Математика')).not.toBeChecked();
  await expect(
    page.getByRole('link', { name: /Уже есть аккаунт/ }),
  ).toHaveAttribute('href', /\/login\?redirect=%2F/);
});
