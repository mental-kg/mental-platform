import { expect, test, type Page } from '@playwright/test';
import metadata from '../../src/app/mocks/diagnostic-metadata.json' with { type: 'json' };
const firstId = '5c030a38-bb76-4e2d-827a-a6d4b79789de';
const secondId = '6c030a38-bb76-4e2d-827a-a6d4b79789de';
const now = '2026-11-10T12:00:00Z';
async function backend(page: Page) {
  let profile = {
    name: 'Алия Тестовая',
    phone: null as string | null,
    email: 'a***@example.com',
    grade: 10,
    goal: 'Поступить в университет',
    subjects: ['math', 'english'],
    role: 'student',
    account_status: 'active',
    study_access: true,
  };
  let signedIn = true;
  let failPatch = false;
  let historyFail = false;
  const patches: unknown[] = [];
  const requests: { path: string; guest: string | undefined }[] = [];
  await page.route('**/auth-api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace('/auth-api', '');
    requests.push({ path, guest: req.headers()['x-guest-id'] });
    if (path === '/auth/logout') {
      signedIn = false;
      await route.fulfill({ status: 204 });
      return;
    }
    if (path === '/auth/login') {
      signedIn = true;
      profile = {
        ...profile,
        name: 'Бек Второй',
        email: 'b***@example.com',
        goal: 'Новая цель',
      };
      await route.fulfill({
        json: { account_status: 'active', study_access: true, role: 'student' },
      });
      return;
    }
    if (!signedIn) {
      await route.fulfill({
        status: 401,
        json: { error: { code: 'unauthorized' } },
      });
      return;
    }
    if (path === '/me') {
      if (req.method() === 'PATCH') {
        const body: unknown = req.postDataJSON();
        patches.push(body);
        if (failPatch) {
          await route.fulfill({
            status: 503,
            json: { error: { code: 'db_busy' } },
          });
          return;
        }
        profile = { ...profile, ...(body as Partial<typeof profile>) };
      }
      await route.fulfill({ json: profile });
      return;
    }
    if (path === '/mock-exam/entitlements') {
      await route.fulfill({
        json: {
          access_level: 'free',
          capabilities: {},
          expires_at: null,
          server_now: now,
        },
      });
      return;
    }
    if (path === '/mock-exam/attempts') {
      if (historyFail) {
        await route.fulfill({
          status: 503,
          json: { error: { code: 'SERVICE_BUSY' } },
        });
        return;
      }
      const cursor = url.searchParams.get('cursor');
      await route.fulfill({
        json: {
          items:
            profile.name === 'Бек Второй'
              ? []
              : [
                  {
                    id: cursor ? secondId : firstId,
                    variant: cursor ? 'full' : 'short',
                    status: 'completed',
                    started_at: now,
                    completed_at: now,
                    score: {
                      points: cursor ? 140 : 125,
                      score_kind: 'training_estimate',
                    },
                  },
                ],
          next_cursor:
            cursor || profile.name === 'Бек Второй' ? null : secondId,
          server_now: now,
        },
      });
      return;
    }
    if (path === '/bank/sections') {
      await route.fulfill({
        json: [{ section: 'math_compare', subject: 'math', count: 12 }],
      });
      return;
    }
    if (path === '/bank/topics') {
      await route.fulfill({
        json: [
          { section: 'math_compare', topic: 'Сравнение величин', count: 12 },
        ],
      });
      return;
    }
    throw new Error(`Unexpected account endpoint ${path}`);
  });
  await page.route('**/backend-api/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('/active')
        ? { attempt: null }
        : metadata,
    }),
  );
  const legacy: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/learning'))
      legacy.push(r.url());
  });
  return {
    patches,
    requests,
    legacy,
    setFailPatch(value: boolean) {
      failPatch = value;
    },
    setHistoryFail(value: boolean) {
      historyFail = value;
    },
    expire() {
      signedIn = false;
    },
  };
}

test('account uses server identity and history, with a shared responsive layout', async ({
  page,
  isMobile,
}) => {
  const api = await backend(page);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Продолжим учиться, Алия' }),
  ).toBeVisible();
  await expect(
    page.getByText('125 баллов · тренировочная оценка'),
  ).toBeVisible();
  for (const path of [
    '/settings',
    '/homework',
    '/practice',
    '/assignments',
    '/progress',
    '/probniki',
  ]) {
    await page.goto(path);
    await expect(page.locator('#platform-main h1')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Профиль: Алия Тестовая' }),
    ).toBeVisible();
    if (!isMobile) {
      const sidebar = await page.locator('.platform-sidebar').boundingBox();
      expect(sidebar?.width).toBe(257);
      const body = await page
        .locator('#platform-main > :first-child')
        .boundingBox();
      expect(body?.x).toBe(257);
      expect(
        await page
          .locator('#platform-main > :first-child')
          .evaluate((el) => getComputedStyle(el).paddingLeft),
      ).toBe('30px');
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  if (isMobile) {
    await page.getByRole('button', { name: 'Открыть меню' }).click();
    const menu = page.getByRole('dialog', { name: 'Меню платформы' });
    await menu.getByRole('link', { name: 'Настройки', exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL('/settings');
  }
  expect(api.legacy).toEqual([]);
  expect(api.requests.every((r) => !r.guest)).toBe(true);
});

test('profile edits reach PATCH /me, survive reload and preserve edits on failure', async ({
  page,
}) => {
  const api = await backend(page);
  await page.goto('/settings');
  await expect(page.getByRole('combobox', { name: 'Класс' })).toHaveValue('10');
  await expect(page.getByRole('option', { name: 'Не указан' })).toHaveCount(0);
  await expect(
    page.getByRole('textbox', { name: 'Электронная почта', exact: true }),
  ).toHaveValue('a***@example.com');
  await page
    .getByRole('textbox', { name: 'Имя', exact: true })
    .fill('Алия Обновлённая');
  await page
    .getByRole('textbox', { name: 'Цель подготовки', exact: true })
    .fill('Поступить на бюджет');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Профиль сохранён' }),
  ).toBeVisible();
  expect(api.patches[0]).toEqual({
    name: 'Алия Обновлённая',
    goal: 'Поступить на бюджет',
  });
  await page.reload();
  await expect(
    page.getByRole('textbox', { name: 'Имя', exact: true }),
  ).toHaveValue('Алия Обновлённая');
  api.setFailPatch(true);
  await page
    .getByRole('textbox', { name: 'Имя', exact: true })
    .fill('Алия Новая');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(
    page.getByText('Не удалось сохранить профиль', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'Имя', exact: true }),
  ).toHaveValue('Алия Новая');
  api.setFailPatch(false);
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Профиль сохранён' }),
  ).toBeVisible();
});

test('history paginates, bank search opens topics, logout clears the previous account', async ({
  page,
}) => {
  await backend(page);
  await page.goto('/progress');
  await page.getByRole('button', { name: 'Показать ещё' }).click();
  await expect(
    page.getByText('140 баллов · тренировочная оценка'),
  ).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Поиск по темам и заданиям' })
    .fill('Математика');
  await page
    .getByRole('link', { name: /Математика · сравнение величин/ })
    .click();
  await expect(
    page.getByText('Сравнение величин', { exact: true }),
  ).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await page.getByRole('button', { name: 'По почте', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Электронная почта' })
    .fill('second@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill('example-password');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Продолжим учиться, Бек' }),
  ).toBeVisible();
  await expect(page.getByText('Первый пробник ещё впереди')).toBeVisible();
  await expect(page.getByText('125 баллов · тренировочная оценка')).toHaveCount(
    0,
  );
});

test('history failure is not replaced by demo data; expired session closes platform', async ({
  page,
}) => {
  const api = await backend(page);
  api.setHistoryFail(true);
  await page.goto('/progress');
  await expect(
    page.getByRole('heading', { name: 'Не удалось загрузить пробники' }),
  ).toBeVisible();
  await expect(page.getByText('125 баллов · тренировочная оценка')).toHaveCount(
    0,
  );
  api.expire();
  await page.reload();
  await expect(page).toHaveURL(/\/login\?redirect=/);
  expect(api.legacy).toEqual([]);
});
