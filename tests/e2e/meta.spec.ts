import { expect, test } from '@playwright/test';
import { rolloutBackend } from '../fixtures/account-rollout';

test('public routes and missing pages set the tab title', async ({ page }) => {
  for (const [path, title] of [
    ['/ort', 'Пробный ОРТ онлайн · mental'],
    ['/login', 'Вход · mental'],
    ['/missing-page', 'Страница не найдена · mental'],
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  }
});

test('account routes update the title during navigation', async ({ page }) => {
  await rolloutBackend(page);
  for (const [path, title] of [
    ['/', 'Главная · mental'],
    ['/homework', 'Мой план · mental'],
    ['/assignments', 'Курсы · mental'],
    ['/practice', 'Практика · mental'],
    ['/probniki', 'Пробные тесты · mental'],
    ['/progress', 'Мой прогресс · mental'],
    ['/saved', 'Сохранённые · mental'],
    ['/settings', 'Настройки · mental'],
    ['/premium', 'Подписка · mental'],
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  }
});
