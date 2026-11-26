import { expect, test } from '../fixtures/platform-test';

test.beforeEach(async ({ context }) => {
  await context.clearCookies({ name: 'mental_auth_demo' });
});

test('phone and password create a cookie session and open the platform', async ({
  page,
}) => {
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Войти в аккаунт' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Попробовать экзамен без входа' }),
  ).toHaveCount(0);

  const phone = page.getByRole('textbox', { name: 'Номер телефона' });
  const password = page.locator('input[name="password"]');
  const submit = page.getByRole('button', { name: 'Войти', exact: true });

  await phone.click();
  await expect(phone).toHaveAttribute('placeholder', '+996 (XXX) XX-XX-XX');
  await expect(phone).toHaveCSS('outline-style', 'solid');
  await expect(phone.locator('..')).toHaveCSS('outline-style', 'none');

  await submit.click();
  await expect(
    page.getByText('Введите номер в формате +996 (XXX) XX-XX-XX.'),
  ).toBeVisible();
  await expect(
    page.getByText('Введите номер в формате +996 (XXX) XX-XX-XX.'),
  ).toHaveCSS('animation-name', 'auth-feedback-enter');
  await expect(page.getByText('Введите пароль.')).toBeVisible();

  await phone.click();
  await phone.pressSequentially('706916165');
  await expect(phone).toHaveValue('+996 (706) 91-61-65');
  await phone.press('Backspace');
  await expect(phone).toHaveValue('+996 (706) 91-61-6');

  await phone.fill('12345');
  await expect(phone).toHaveValue('+996 (123) 45');
  await password.fill('incorrect');
  await submit.click();
  await expect(
    page.getByText('Введите номер в формате +996 (XXX) XX-XX-XX.'),
  ).toBeVisible();

  await phone.fill('+996 (706) 91-61-65');
  await expect(phone).toHaveValue('+996 (706) 91-61-65');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText(
    'Проверьте номер телефона и пароль.',
  );
  await expect(page.getByRole('alert')).toHaveCSS(
    'animation-name',
    'auth-feedback-enter',
  );
  await expect(password).toBeEmpty();

  await password.fill('200x30003x');
  await page.getByRole('button', { name: 'Показать пароль' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(
    page.getByRole('button', { name: 'Скрыть пароль' }).locator('svg'),
  ).toHaveCSS('animation-name', 'auth-eye-change');
  await page.getByRole('button', { name: 'Скрыть пароль' }).click();
  await submit.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('heading', { name: 'Продолжим учиться, Тестовый' }),
  ).toBeVisible();
  await expect(page.locator('#platform-main')).toHaveCSS(
    'background-color',
    'rgb(252, 255, 255)',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
