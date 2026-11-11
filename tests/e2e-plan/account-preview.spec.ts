import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }, info) => {
  await page.setViewportSize(
    info.project.name.includes('mobile')
      ? { width: 390, height: 844 }
      : { width: 1440, height: 1000 },
  );
});
test('five mock account pages render without overflow and keep a single shell main', async ({
  page,
}, info) => {
  for (const [path, title] of [
    ['/progress', 'Мой прогресс'],
    ['/profile', 'Профиль'],
    ['/settings', 'Настройки'],
    ['/saved', 'Сохранённые'],
    ['/ranking', 'Рейтинг'],
  ] as const) {
    await page.goto(path);
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('main')).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `.impeccable/review/account-preview/${info.project.name}-${path.slice(1)}.png`,
      fullPage: true,
      scale: 'css',
    });
  }
});
test('profile editing saves locally, updates profile and ranking, and survives reload', async ({
  page,
}) => {
  const realWrites: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PATCH' && request.url().includes('/me'))
      realWrites.push(request.url());
  });
  await page.goto('/settings');
  await page.getByLabel('Имя', { exact: true }).fill('Алия Новая');
  await page
    .getByRole('button', { name: 'Сохранить изменения', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Изменения сохранены');
  await page.goto('/profile');
  await expect(
    page.getByRole('heading', { name: 'Алия Новая', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Алия Новая', exact: true }),
  ).toBeVisible();
  await page.goto('/ranking');
  await expect(
    page.getByText('Алия Новая', { exact: true }).first(),
  ).toBeVisible();
  expect(realWrites).toEqual([]);
});
test('saved filters, search, removal and undo work with durable state', async ({
  page,
}) => {
  await page.goto('/saved');
  await page.getByRole('button', { name: /^Уроки/ }).click();
  await expect(page.locator('.ap-saved__card')).toHaveCount(2);
  await page.getByLabel('Поиск по сохранённому').fill('невозможный запрос');
  await expect(page.locator('.ap-saved__card')).toHaveCount(0);
  await page.getByLabel('Поиск по сохранённому').fill('');
  await page
    .getByRole('button', {
      name: 'Убрать из сохранённого: Доли и проценты',
      exact: true,
    })
    .click();
  await expect(page.getByRole('status')).toContainText('Материал удалён');
  await expect(
    page.getByRole('button', {
      name: 'Убрать из сохранённого: Доли и проценты',
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(
    page.getByRole('button', {
      name: 'Убрать из сохранённого: Доли и проценты',
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', {
      name: 'Убрать из сохранённого: Доли и проценты',
      exact: true,
    }),
  ).toBeVisible();
});
test('ranking periods, search, details, and mock privacy preference work', async ({
  page,
}) => {
  await page.goto('/ranking');
  await page.getByRole('button', { name: 'Месяц', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Месяц', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Поиск ученика').fill('Алия');
  await page
    .getByRole('button', {
      name: 'Показать подробности: Алия Садыкова',
      exact: true,
    })
    .click();
  await expect(
    page.getByText('Математика', { exact: true }).last(),
  ).toBeVisible();
  await page
    .getByRole('button', {
      name: 'Скрыть подробности: Алия Садыкова',
      exact: true,
    })
    .click();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Обучение', exact: true }).click();
  await page
    .getByRole('checkbox', { name: /Скрыть профиль из рейтинга/ })
    .check();
  await page
    .getByRole('button', { name: 'Сохранить изменения', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Изменения сохранены');
  await page.goto('/ranking');
  await expect(page.getByText('Алия Садыкова', { exact: true })).toHaveCount(0);
});
test('failed mock save keeps edits and does not announce success', async ({
  page,
}) => {
  await page.goto('/settings');
  await page.getByLabel('Имя', { exact: true }).fill('Не потерять правки');
  await page.evaluate(() => {
    const original = Storage.prototype.setItem.bind(localStorage);
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'mental-account-preview:v1')
        throw new DOMException('quota', 'QuotaExceededError');
      original(key, value);
    };
  });
  await page
    .getByRole('button', { name: 'Сохранить изменения', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить');
  await expect(page.getByLabel('Имя', { exact: true })).toHaveValue(
    'Не потерять правки',
  );
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('progress tabs support keyboard navigation and invalid profile edits stay local', async ({
  page,
}) => {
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
  await page.goto('/settings');
  await page.getByLabel('Имя', { exact: true }).fill('А');
  await page
    .getByRole('button', { name: 'Сохранить изменения', exact: true })
    .click();
  await expect(
    page.getByText('Введите имя: не меньше 2 букв', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Имя', { exact: true })).toBeFocused();
  await page.getByLabel('Имя', { exact: true }).fill('Несохранённая Алия');
  await page.getByRole('button', { name: 'Уведомления', exact: true }).click();
  await page.getByRole('button', { name: 'Профиль', exact: true }).click();
  await expect(page.getByLabel('Имя', { exact: true })).toHaveValue(
    'Несохранённая Алия',
  );
  await page.goto('/profile');
  await expect(
    page.getByRole('heading', { name: 'Алия Садыкова', exact: true }),
  ).toBeVisible();
});
