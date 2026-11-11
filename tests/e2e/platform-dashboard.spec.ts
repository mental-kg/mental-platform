import { expect, test } from '@playwright/test';

test('dashboard shows confirmed lesson progress and opens the next lesson', async ({
  page,
}) => {
  for (const path of ['/', '/dashboard']) {
    await page.goto(path);
    const goal = page.getByRole('region', { name: 'Иду к 200 баллам ОРТ' });
    await expect(goal).toBeVisible();
    await expect(
      goal.getByRole('progressbar', { name: 'Пройденные уроки', exact: true }),
    ).toHaveAttribute('value', '2');
    await expect(
      goal.getByRole('progressbar', { name: 'Пройденные уроки', exact: true }),
    ).toHaveAttribute('max', '8');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByRole('link', { name: 'Начать урок', exact: true }).click();
  await expect(page).toHaveURL(/assignments\?item=math-lesson-2/);
  await expect(
    page.getByRole('button', { name: 'Перейти к вопросам' }),
  ).toBeVisible();
});

test('each practice selector opens its matching activity', async ({ page }) => {
  for (const [name, id] of [
    ['Математика', 'math'],
    ['Аналогии', 'analogies'],
    ['Понимание текста', 'reading'],
    ['Практическая грамматика', 'grammar'],
  ]) {
    await page.goto('/');
    const preparation = page.getByRole('region', {
      name: 'Твой план на сегодня',
    });
    const select = preparation
      .getByRole('list', { name: 'Разделы ОРТ' })
      .getByRole('button', { name: new RegExp(name ?? '') });
    await select.click();
    await expect(select).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#ort-preparation-card h3')).toHaveText(
      name ?? '',
    );
    await preparation
      .getByRole('link', { name: 'Начать', exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/practice\\?item=${String(id)}-practice-1`),
    );
    await expect(page.getByRole('radio').first()).toBeVisible();
  }
});

test('sidebar and keyboard trapped mobile menu navigate between real routes', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  if (isMobile) {
    const trigger = page.getByRole('button', { name: 'Открыть меню' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Меню платформы' });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('link').filter({ hasText: /^(Мой план|Курсы)$/ }),
    ).toHaveText(['Мой план', 'Курсы']);
    await dialog
      .getByRole('link', { name: 'Мой прогресс', exact: true })
      .focus();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Закрыть меню' }),
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByRole('link', { name: 'Мой план', exact: true }).click();
  } else {
    const nav = page.getByRole('navigation', { name: 'Разделы платформы' });
    await expect(nav.getByRole('link')).toHaveCount(6);
    await expect(
      nav.getByRole('button', { name: 'Настройки', exact: true }),
    ).toBeDisabled();
    await expect(
      nav.getByRole('button', { name: 'Сохранённые', exact: true }),
    ).toBeDisabled();
    await expect(
      nav.getByRole('button', { name: 'Рейтинг', exact: true }),
    ).toBeDisabled();
    await expect(
      nav.getByRole('link').filter({ hasText: /^(Мой план|Курсы)$/ }),
    ).toHaveText(['Мой план', 'Курсы']);
    await expect(
      nav.getByRole('link', { name: 'Главная', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('link', { name: 'Мой план', exact: true }).click();
  }
  await expect(page).toHaveURL(/\/homework$/);
  await expect(
    page.getByRole('heading', { name: 'Мой план', exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of [
    '/',
    '/homework',
    '/assignments',
    '/practice',
    '/progress',
    '/probniki',
    '/ort',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  for (const path of ['/learning', '/mock-exams', '/settings']) {
    await page.goto(path);
    await expect(
      page.getByText('Страница не найдена. Проверьте адрес.'),
    ).toBeVisible();
  }
});

test('search opens matching lessons and handles empty results', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const search = page.getByRole('textbox', {
    name: 'Поиск по темам и заданиям',
  });
  await search.fill('уравнения');
  await page
    .locator('.platform-search__results')
    .getByRole('link')
    .first()
    .click();
  await expect(page).toHaveURL(/assignments\?item=math-lesson-2/);
  await search.fill('несуществующая тема');
  await expect(
    page.getByText('Ничего не найдено. Попробуйте другое название.'),
  ).toBeVisible();
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await expect(page.locator('.platform-search__results')).toHaveCount(0);
});
