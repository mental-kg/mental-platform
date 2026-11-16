import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { rolloutBackend, rolloutProfile } from '../fixtures/account-rollout';
import { mockDiagnosticApi } from '../fixtures/diagnostic-handlers';

test.use({ storageState: { cookies: [], origins: [] } });

async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page }).analyze();
  const severe = result.violations
    .filter((violation) =>
      ['serious', 'critical'].includes(violation.impact ?? ''),
    )
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      targets: violation.nodes.map((node) => node.target),
    }));
  expect(severe).toEqual([]);
}

test('public ORT, question and result have no serious axe findings', async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  await context.route('**/auth-api/**', (route) =>
    route.fulfill({ status: 401, json: { error: { code: 'unauthorized' } } }),
  );
  await mockDiagnosticApi(context);
  await page.goto('/ort');
  await expect(
    page.getByRole('link', { name: 'Выбрать короткий' }),
  ).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Выбрать короткий' }).click();
  await expect(
    page.getByRole('heading', { name: 'Короткий пробник' }),
  ).toBeVisible();
  await expectAccessible(page);

  await page
    .getByRole('textbox', { name: 'Имя и фамилия' })
    .fill('Тестовый Ученик');
  await page
    .getByRole('textbox', { name: 'Номер телефона' })
    .fill('+996700123456');
  await page.getByRole('textbox', { name: 'Номер школы' }).fill('12');
  const region = page.getByRole('combobox', { name: 'Регион' });
  const touch = await page.evaluate(
    () => window.matchMedia('(pointer: coarse)').matches,
  );
  if (touch) await region.tap();
  else await region.click();
  const bishkek = page.getByRole('option', { name: 'Бишкек', exact: true });
  if (touch) await bishkek.tap();
  else await bishkek.click();
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: 'Начать пробник', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 1 из 4' }),
  ).toBeVisible();
  await expect(page.locator('.math-loading')).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole('radio').nth(1).check();
  await expect(page.locator('.diagnostic-save')).toHaveText('Ответы сохранены');
  await page
    .getByRole('button', { name: 'Завершить пробник', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Завершить и увидеть результат' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Ваш результат пробника' }),
  ).toBeVisible();
  await expectAccessible(page);
});

test('login has no serious axe findings', async ({ page }) => {
  await rolloutBackend(page, { guest: true });
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Войти в аккаунт' }),
  ).toBeVisible();
  await expectAccessible(page);
});

test('registration parent consent has no serious axe findings', async ({
  page,
}) => {
  await rolloutBackend(page);
  await page.route('**/auth-api/me', (route) =>
    route.fulfill({
      json: {
        ...rolloutProfile,
        account_status: 'pending_parent_consent',
        study_access: false,
      },
    }),
  );
  await page.goto('/register');
  await expect(
    page.getByRole('heading', { name: 'Согласие родителя' }),
  ).toBeVisible();
  await expectAccessible(page);
});

test('account pages have no serious axe findings', async ({ page }) => {
  await rolloutBackend(page);
  for (const path of ['/homework', '/practice', '/premium', '/settings']) {
    await page.goto(path);
    await expect(
      page.locator('main').getByRole('heading').first(),
    ).toBeVisible();
    await expectAccessible(page);
  }
});
