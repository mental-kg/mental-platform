import { test, expect, type Page } from '@playwright/test';
async function start(page: Page) {
  await page.goto('/exam/math');
  await expect(
    page.getByRole('heading', {
      name: 'Проверь свои знания по математике ОРТ',
    }),
  ).toBeVisible();
  await page
    .getByRole('checkbox', { name: 'Я понял(а) правила теста' })
    .check();
  await page.getByRole('button', { name: 'Начать тестирование' }).click();
  await expect(
    page.getByRole('heading', { name: 'Задание 1 из 30' }),
  ).toBeVisible();
}
async function jump(page: Page, number: number) {
  const mobile = page.getByRole('button', { name: /^Вопросы \d+\/30$/ });
  if (await mobile.isVisible()) await mobile.click();
  await page
    .getByRole('button', { name: new RegExp(`^Задание ${String(number)},`) })
    .click();
  await expect(
    page.getByRole('heading', { name: `Задание ${String(number)} из 30` }),
  ).toBeVisible();
}
test('30 questions: correction lock, flags, reload, exact results and review', async ({
  page,
}) => {
  await start(page);
  await expect(page.locator('.timer')).toHaveText(/(?:30:00|29:\d{2})/);
  // Browsers match :indeterminate on every radio in an unanswered group.
  // Mixed-state checkbox paint must not make those radios look selected.
  const marks = page.locator('.selection-radio .selection-mark');
  await expect(marks).toHaveCount(4);
  for (const mark of await marks.all()) {
    await expect(mark).toHaveCSS('background-color', 'rgb(252, 255, 255)');
  }
  await page
    .getByRole('radio', { name: 'Величина в колонке А больше', exact: true })
    .check();
  await page
    .getByRole('radio', { name: 'Величина в колонке Б больше', exact: true })
    .check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio').first()).toBeDisabled();
  await page.getByRole('button', { name: 'Отметить, чтобы вернуться' }).click();
  await page.reload();
  await expect(
    page.getByRole('radio', {
      name: 'Величина в колонке Б больше',
      exact: true,
    }),
  ).toBeChecked();
  await expect(page.getByRole('radio').first()).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Отмечено — снять отметку' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await jump(page, 4);
  await page
    .getByRole('radio', { name: 'Недостаточно информации для сравнения' })
    .check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await jump(page, 26);
  await expect(
    page.getByRole('img', { name: /Прямоугольный треугольник/ }),
  ).toBeVisible();
  await jump(page, 30);
  await page
    .getByRole('radio', { name: 'Величина в колонке А больше', exact: true })
    .check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Далее', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Завершить', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Без ответа: 27');
  await expect(
    page.getByRole('button', { name: 'Вернуться к вопросам' }),
  ).toBeFocused();
  await page
    .getByRole('button', { name: 'Завершить тест', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Пробник завершён' }),
  ).toBeVisible();
  await expect(page.locator('.math-score > strong')).toHaveText('3 / 30');
  await expect(page.locator('.math-result-metrics')).toContainText('10%');
  await page.getByText('Задание 1 · Дроби', { exact: true }).click();
  await expect(
    page.getByText('3/5 = 0,60, а 0,60 < 0,62.', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Получить персональный план подготовки' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'План по результатам этой попытки' }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator('.math-score > strong')).toHaveText('3 / 30');
});
test('offline coalesced answer persists and is synced before editing resumes', async ({
  page,
  context,
}) => {
  await start(page);
  await context.setOffline(true);
  await page
    .getByRole('radio', { name: 'Величина в колонке А больше', exact: true })
    .check();
  await page
    .getByRole('radio', { name: 'Величина в колонке Б больше', exact: true })
    .check();
  await expect(
    page.getByText('Ожидает подключения', { exact: true }),
  ).toBeVisible();
  await page.goto('about:blank');
  await context.setOffline(false);
  await page.goto('/exam/math');
  await page.getByRole('link', { name: 'Продолжить тест' }).click();
  await expect(
    page.getByRole('radio', {
      name: 'Величина в колонке Б больше',
      exact: true,
    }),
  ).toBeChecked();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio').first()).toBeDisabled();
});
test('server deadline closes the attempt even after reload', async ({
  page,
}) => {
  await start(page);
  await page
    .getByRole('radio', { name: 'Величина в колонке Б больше', exact: true })
    .check();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
  await page.clock.setSystemTime(Date.now() + 31 * 60 * 1000);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Пробник завершён' }),
  ).toBeVisible();
  await expect(page.getByText('Время вышло.', { exact: false })).toBeVisible();
  await expect(page.locator('.math-score > strong')).toHaveText('1 / 30');
  await expect(page.locator('.math-result-metrics')).toContainText('30:00');
});
test('keyboard shortcuts respect dialogs, native radio keys and reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await page.getByRole('heading', { name: 'Задание 1 из 30' }).focus();
  await page.keyboard.press('2');
  await expect(
    page.getByRole('radio', {
      name: 'Величина в колонке Б больше',
      exact: true,
    }),
  ).toBeChecked();
  await page.getByRole('button', { name: 'Завершить', exact: true }).click();
  await page.keyboard.press('1');
  await page.getByRole('button', { name: 'Вернуться к вопросам' }).click();
  await expect(
    page.getByRole('button', { name: 'Завершить', exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole('radio', {
      name: 'Величина в колонке Б больше',
      exact: true,
    }),
  ).toBeChecked();
  expect(
    await page
      .locator('.math-question-transition')
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('none');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('result is unavailable while active, and URL does not grant another browser access', async ({
  page,
  browser,
}) => {
  await start(page);
  const url = page.url();
  await page.goto(`${url}/result`);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Пробник завершён' }),
  ).not.toBeVisible();
  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto(url);
  await expect(other.getByRole('alert')).toBeVisible();
  await expect(other.getByRole('radio')).toHaveCount(0);
  await context.close();
});
