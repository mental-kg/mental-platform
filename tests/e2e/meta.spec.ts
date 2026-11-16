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

test('private routes set noindex while the public ORT route stays indexable', async ({
  page,
}) => {
  await rolloutBackend(page);
  for (const path of [
    '/login',
    '/register',
    '/homework',
    '/premium',
    '/settings',
  ]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    );
  }
  await page.goto('/login');
  await page
    .getByRole('link', { name: 'Попробовать экзамен без входа' })
    .click();
  await expect(page).toHaveURL('/ort');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test('robots and sitemap are served as files instead of the SPA document', async ({
  request,
}) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain(
    'Sitemap: https://app.mental.kg/sitemap.xml',
  );

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain(
    '<loc>https://app.mental.kg/ort</loc>',
  );
});
