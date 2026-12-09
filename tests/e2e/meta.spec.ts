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
  test.setTimeout(90_000);
  await rolloutBackend(page);
  for (const [path, title] of [
    ['/', 'Главная · mental'],
    ['/homework', 'Мой путь · mental'],
    ['/assignments', 'Библиотека · mental'],
    ['/mistakes', 'Мои ошибки · mental'],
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

test('every app route is closed from search engines', async ({ page }) => {
  await rolloutBackend(page);
  for (const path of [
    '/ort',
    '/login',
    '/register',
    '/homework',
    '/premium',
    '/settings',
  ]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
      'content',
      /noindex/,
    );
  }
});

test('robots is a file that lets crawlers see noindex and lists no sitemap', async ({
  request,
}) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  const text = await robots.text();
  expect(text).toContain('Allow: /');
  expect(text).not.toContain('Sitemap:');
});
