import { expect, test } from '@playwright/test';
import { rolloutAttemptId, rolloutBackend } from '../fixtures/account-rollout';

test('theme switches immediately, persists on reload and follows the device when selected', async ({
  page,
  isMobile,
}, testInfo) => {
  await page.setViewportSize({ width: isMobile ? 360 : 1280, height: 800 });
  await rolloutBackend(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings');
  const root = page.locator('html');
  const themes = page.getByRole('group', { name: 'Тема оформления' });
  await themes.getByRole('button', { name: 'Тёмная', exact: true }).click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(
    themes.getByRole('button', { name: 'Тёмная', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: testInfo.outputPath('settings-dark.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(themes).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await themes.getByRole('button', { name: 'Как на устройстве' }).click();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.goto('/practice?attempt=' + rolloutAttemptId);
  await expect(page.getByText('Найдите треть от 24.')).toBeVisible();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({
    path: testInfo.outputPath('practice-dark.png'),
    fullPage: true,
    animations: 'disabled',
  });
});

test('theme choice synchronizes between tabs and storage failure does not claim persistence', async ({
  page,
  context,
}) => {
  await rolloutBackend(page);
  await page.goto('/settings');
  const other = await context.newPage();
  await rolloutBackend(other);
  await other.goto('/settings');
  await page.getByRole('button', { name: 'Тёмная', exact: true }).click();
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
  });
  await page.getByRole('button', { name: 'Светлая', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(
    page.getByText(
      'Тема применена. Браузер не разрешил сохранить выбор после закрытия страницы.',
    ),
  ).toBeVisible();
  await other.close();
});
