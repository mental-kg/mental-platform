import { expect, test } from '../fixtures/diagnostic-test';

test.use({ storageState: { cookies: [], origins: [] } });

test('server deadline reconciliation fades through Miki and reveals loading failures', async ({
  page,
  context,
  diagnostic,
}) => {
  await page.goto('/ort?variant=short');
  await page
    .getByRole('textbox', { name: 'Имя и фамилия' })
    .fill('Тестовый Ученик');
  await page
    .getByRole('textbox', { name: 'Номер телефона' })
    .fill('+996700123456');
  await page.getByRole('textbox', { name: 'Номер школы' }).fill('12');
  const region = page.getByRole('combobox', { name: 'Регион' });
  await region.press('ArrowDown');
  await expect(
    page.getByRole('option', { name: 'Чуйская область', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('End');
  await expect(
    page.getByRole('option', { name: 'Бишкек', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(region).toContainText('Бишкек');
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: 'Начать пробник', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 1 из 4', exact: true }),
  ).toBeVisible();

  let releaseQuestions = () => {};
  const held = new Promise<void>((resolve) => {
    releaseQuestions = resolve;
  });
  await context.route('**/sections/math_choice/questions', async (route) => {
    await held;
    await route.fallback();
  });
  diagnostic.expireActiveSection();
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  const transition = page.getByRole('status', {
    name: 'Переходим к следующему разделу',
  });
  await expect(transition).toBeVisible();
  await expect(transition).toHaveCSS('opacity', '1');
  await expect(transition).toContainText('Загружаем следующий раздел…');
  await expect(page.getByRole('region', { name: 'Задание' })).toHaveCount(0);
  releaseQuestions();
  await expect(transition).toHaveCount(0);
  await expect(
    page.getByRole('heading', {
      name: 'Математика · выбор ответа',
      exact: true,
    }),
  ).toBeFocused();
  await expect(page.locator('.diagnostic-clock')).not.toHaveText('00:00');

  await context.route('**/sections/verbal/questions', (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  diagnostic.expireActiveSection();
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(
    page.getByRole('button', { name: 'Повторить', exact: true }),
  ).toBeVisible();
  await expect(transition).toHaveCount(0);
});
