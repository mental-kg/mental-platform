import { test, expect, type Page } from '@playwright/test';
async function start(page: Page) {
  await page.goto('/exam/ort');
  await expect(
    page.getByRole('heading', { name: 'Пробный ОРТ', exact: true }),
  ).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Начать бесплатный пробник' }).click();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 1 из 6' }),
  ).toBeVisible();
}
test('answers, navigates, reloads, resumes and completes the exam', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('radio', { name: /12 учеников/ }).check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Следующий' }).click();
  await page.getByRole('radio', { name: '5', exact: true }).check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 2 из 6' }),
  ).toBeVisible();
  await expect(
    page.getByRole('radio', { name: '5', exact: true }),
  ).toBeChecked();
  await page.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page.getByRole('radio', { name: /12 учеников/ })).toBeChecked();
  await page.getByRole('button', { name: 'Завершить экзамен' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Без ответа: 4');
  await page.getByRole('button', { name: 'Получить результат' }).click();
  await expect(page).toHaveURL(/\/result$/);
  await expect(
    page.getByRole('heading', { name: 'Результат попытки' }),
  ).toBeVisible();
  await expect(page.getByText('2 из 6', { exact: true })).toHaveCount(2);
  await expect(page.getByText(/Демонстрационный результат/)).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Результат попытки' }),
  ).toBeVisible();
});
test('keeps an offline answer and syncs the latest selection on reconnect', async ({
  page,
  context,
}) => {
  await start(page);
  await context.setOffline(true);
  await page.getByRole('radio', { name: /10 учеников/ }).check();
  await expect(
    page.getByText('Ожидает подключения', { exact: true }),
  ).toBeVisible();
  await page.getByRole('radio', { name: /12 учеников/ }).check();
  await expect(
    page.getByText('Ожидает подключения', { exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: /12 учеников/ })).toBeChecked();
});
test('recovers a pending IndexedDB queue after reload', async ({
  page,
  context,
}) => {
  await start(page);
  await context.setOffline(true);
  await page.getByRole('radio', { name: /12 учеников/ }).check();
  await expect(
    page.getByText('Ожидает подключения', { exact: true }),
  ).toBeVisible();
  // Leave the exam before reconnect so recovery, not the online handler, replays it.
  await page.goto('about:blank');
  await context.setOffline(false);
  await page.goto('/exam/ort');
  await page.getByRole('link', { name: 'Продолжить экзамен' }).click();
  await expect(page.getByRole('radio', { name: /12 учеников/ })).toBeChecked();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
});
test('prevents simultaneous editing in two tabs', async ({ page, context }) => {
  await start(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByRole('alert')).toContainText('другой вкладке');
  await other.close();
  await page.getByRole('radio', { name: /12 учеников/ }).check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
});
test('an attempt URL alone gives another browser no access', async ({
  page,
  browser,
}) => {
  await start(page);
  const context = await browser.newContext();
  const stranger = await context.newPage();
  await stranger.goto(page.url());
  await expect(stranger.getByRole('alert')).toContainText('не найдены');
  await context.close();
});
test('has no horizontal overflow and supports question navigation', async ({
  page,
}) => {
  await start(page);
  await page
    .getByRole('button', { name: 'Вопрос 6, без ответа', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 6 из 6' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(page.getByRole('button', { name: 'Следующий' })).toBeDisabled();
});
test('unknown routes have a recovery link', async ({ page }) => {
  await page.goto('/not-a-page');
  await expect(page.getByRole('alert')).toContainText('Страница не найдена');
  await expect(
    page.getByRole('link', { name: 'К пробным экзаменам' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'К пробным экзаменам' }).click();
  await expect(page).toHaveURL(/\/probniki\/?$/);
});

test('reload after the server deadline finalizes the attempt', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('radio', { name: /12 учеников/ }).check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  // The demo server uses Date; move it past its deadline, then obtain a fresh snapshot.
  await page.clock.setSystemTime(Date.now() + 21 * 60 * 1000);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Результат попытки' }),
  ).toBeVisible();
  await expect(page.getByText('1 из 6', { exact: true })).toHaveCount(2);
});
