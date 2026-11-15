import { expect, test } from '../fixtures/platform-test';

test.beforeEach(async ({ context, page }) => {
  await context.clearCookies({ name: 'mental_auth_demo' });
  // Do not visit the live landing or send a real registration request.
  await page.route('https://mental.kg/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<main>Консультация</main>',
    }),
  );
});

test('new students enter consultation from the signup link', async ({
  page,
}) => {
  await page.goto('/homework');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await page
    .getByRole('link', { name: /Нет аккаунта\? Зарегистрироваться/ })
    .click();
  await expect(page).toHaveURL('https://mental.kg/ru/consultation');
});

test('registration handoff preserves supported subject choices', async ({
  page,
}) => {
  await page.goto('/register?subjects=math,history_kg,biology');
  await expect(page).toHaveURL(
    'https://mental.kg/ru/consultation?subjects=math%2Chistory%2Cbiology',
  );
});

test('invalid subjects and external redirects are not forwarded', async ({
  page,
}) => {
  await page.goto(
    '/register?subjects=math,unknown&redirect=https%3A%2F%2Fevil.example',
  );
  await expect(page).toHaveURL('https://mental.kg/ru/consultation');
});

test('existing child can finish parent consent without a new questionnaire', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    {
      name: 'mental_auth_demo',
      value: 'pending',
      url: baseURL ?? 'http://127.0.0.1:4173',
    },
  ]);
  await page.goto('/register?redirect=%2Fhomework');
  await expect(
    page.getByRole('heading', { name: 'Согласие родителя' }),
  ).toBeVisible();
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

test('session failure offers retry without treating an existing student as new', async ({
  page,
}) => {
  await page.route('**/auth-api/me', (route) =>
    route.fulfill({ status: 503, json: { error: { code: 'busy' } } }),
  );
  await page.goto('/register');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === '/register');
  await expect(page.getByRole('button', { name: 'Повторить' })).toBeVisible();
});
