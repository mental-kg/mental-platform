import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }, info) => {
  await page.setViewportSize(
    info.project.name.includes('mobile')
      ? { width: 390, height: 844 }
      : { width: 1440, height: 1000 },
  );
});

test('progress stays inside the platform layout', async ({ page }, info) => {
  await page.goto('/progress');
  await expect(
    page.getByRole('heading', { name: 'Мой прогресс', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  const bounds = await page.evaluate(() => {
    const main = document.querySelector('#platform-main');
    const content = main?.querySelector('.account-preview');
    if (!main || !content) return null;
    return {
      mainLeft: main.getBoundingClientRect().left,
      contentLeft: content.getBoundingClientRect().left,
      headingLeft: content.querySelector('h1')?.getBoundingClientRect().left,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
    };
  });
  if (!bounds || bounds.headingLeft === undefined)
    throw new Error('Не найден контейнер страницы');
  expect(bounds.contentLeft).toBeGreaterThanOrEqual(bounds.mainLeft);
  expect(bounds.headingLeft).toBeGreaterThanOrEqual(
    bounds.mainLeft + (info.project.name.includes('mobile') ? 16 : 24),
  );
  expect(bounds.documentWidth).toBeLessThanOrEqual(bounds.viewportWidth);
  await page.screenshot({
    path: `.impeccable/review/account-preview/${info.project.name}-progress.png`,
    fullPage: true,
    scale: 'css',
  });
});

test('progress shows the signed-in account instead of the preview identity', async ({
  page,
}) => {
  await page.goto('/progress');
  await expect(page.locator('.ap-progress__person')).toContainText(
    'Тестовый ученик',
  );
  await expect(page.locator('.ap-progress__person')).toContainText('11 класс');
  await expect(page.getByText('Алия Садыкова', { exact: true })).toHaveCount(0);
  await expect(page.getByText('баллов · демо')).toBeVisible();

  await page.evaluate(async () => {
    const response = await fetch('/auth-api/me', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Зарегистрированный ученик' }),
    });
    if (!response.ok) throw new Error('Не удалось обновить тестовый аккаунт');
    window.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.ap-progress__person')).toContainText(
    'Зарегистрированный ученик',
  );
  await expect(
    page.locator('.platform-topbar__profile .ui-avatar'),
  ).toHaveAttribute('aria-label', 'Зарегистрированный ученик');
});

test('removed pages and navigation links are unavailable', async ({
  page,
}, info) => {
  await page.goto('/progress');
  await expect(
    page.getByRole('heading', { name: 'Мой прогресс', exact: true }),
  ).toBeVisible();
  if (info.project.name.includes('mobile')) {
    await page.getByRole('button', { name: 'Открыть меню' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Меню платформы' }),
    ).toBeVisible();
  }
  for (const label of ['Профиль']) {
    await expect(
      page
        .getByRole('navigation', { name: 'Разделы платформы' })
        .getByText(label, {
          exact: true,
        }),
    ).toHaveCount(0);
  }
  for (const label of ['Сохранённые', 'Рейтинг', 'Настройки']) {
    await expect(
      page
        .getByRole('navigation', { name: 'Разделы платформы' })
        .getByRole('button', { name: label, exact: true }),
    ).toBeDisabled();
  }
  for (const path of ['/saved', '/ranking', '/profile', '/settings']) {
    await page.goto(path);
    await expect(
      page.getByText('Страница не найдена. Проверьте адрес.'),
    ).toBeVisible();
  }
});

test('progress tabs support keyboard navigation', async ({ page }) => {
  await page.goto('/progress');
  const overview = page.getByRole('tab', { name: 'Обзор', exact: true });
  const history = page.getByRole('tab', {
    name: 'История занятий',
    exact: true,
  });
  await overview.focus();
  await page.keyboard.press('ArrowRight');
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await expect(history).toBeFocused();
  await page.keyboard.press('Home');
  await expect(overview).toHaveAttribute('aria-selected', 'true');
  await expect(overview).toBeFocused();
});
