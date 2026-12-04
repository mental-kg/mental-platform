import { expect, test } from '../fixtures/diagnostic-test';

test.use({ storageState: { cookies: [], origins: [] } });

// Варианты ответа сеткой 2×2, как в бланке ОРТ: «А Б» сверху, «В Г» снизу.
test('short answer options are laid out as a 2×2 grid', async ({ page }) => {
  await page.goto('/ort?variant=short');
  await page
    .getByRole('textbox', { name: 'Имя и фамилия' })
    .fill('Тестовый Ученик');
  await page
    .getByRole('textbox', { name: 'Номер телефона' })
    .fill('+996700123456');
  await page.getByRole('textbox', { name: 'Школа' }).fill('12');
  const region = page.getByRole('combobox', { name: 'Регион' });
  await region.press('ArrowDown');
  await expect(
    page.getByRole('option', { name: 'Чуйская область', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('End');
  await expect(
    page.getByRole('option', { name: 'Бишкек', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(region).toContainText('Бишкек');
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: 'Начать пробник', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 1 из 4', exact: true }),
  ).toBeVisible();

  const answers = page.locator('fieldset.diagnostic-answers');
  await expect(answers).toHaveClass(/options-grid-2x2/);
  const boxes = await answers
    .locator(':scope > :not(legend)')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y) };
      }),
    );
  expect(boxes).toHaveLength(4);
  const [a, b, v, g] = boxes as [
    (typeof boxes)[number],
    (typeof boxes)[number],
    (typeof boxes)[number],
    (typeof boxes)[number],
  ];
  expect(a.y).toBe(b.y);
  expect(b.x).toBeGreaterThan(a.x);
  expect(v.y).toBeGreaterThan(a.y);
  expect(v.x).toBe(a.x);
  expect(g.y).toBe(v.y);
  expect(g.x).toBe(b.x);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
