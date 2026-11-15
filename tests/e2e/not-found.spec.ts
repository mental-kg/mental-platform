import { expect, test } from '../fixtures/diagnostic-test';

test('unknown routes have a recovery link', async ({ page }) => {
  await page.goto('/not-a-page');
  await expect(page.getByRole('alert')).toContainText('Страница не найдена');
  await page.getByRole('link', { name: 'К пробным экзаменам' }).click();
  await expect(page).toHaveURL(/\/ort\/?$/);
});
