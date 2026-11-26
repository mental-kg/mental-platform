import { expect, test } from '../fixtures/diagnostic-test';

test('catalogue opens without an application service worker', async ({
  page,
}) => {
  await page.goto('/ort');
  await expect(
    page.getByRole('heading', { name: 'С чего начать подготовку к ОРТ?' }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        async () => (await navigator.serviceWorker.getRegistrations()).length,
      ),
    )
    .toBe(0);
  await page.goto('/components');
  await expect(
    page.getByRole('heading', { name: 'Компоненты mental' }),
  ).toBeVisible();
  await expect(page.locator('.math-error')).toHaveCount(0);
});

test('custom controls support native keyboard navigation and mixed selection', async ({
  page,
}) => {
  await page.goto('/components');
  await expect(
    page.getByRole('heading', { name: 'Компоненты mental' }),
  ).toBeVisible();
  const all = page.getByRole('checkbox', { name: 'Все темы', exact: true });
  await expect(all).toBeChecked({ indeterminate: true });
  await all.focus();
  await page.keyboard.press('Space');
  await expect(
    page.getByRole('checkbox', { name: 'Чтение и понимание' }),
  ).toBeChecked();
  await all.uncheck();
  await expect(
    page.getByRole('checkbox', { name: 'Математика', exact: true }),
  ).not.toBeChecked();
  await page.getByRole('radio', { name: '15 минут в день' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(
    page.getByRole('radio', { name: '30 минут в день' }),
  ).toBeChecked();
  await page.getByRole('radio', { name: '25', exact: true }).check();
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Попробуйте ещё раз' }),
  ).toBeVisible();
  await expect(
    page.getByRole('radio', { name: '25', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Ответить снова' }).click();
  await expect(
    page.getByRole('radio', { name: '25', exact: true }),
  ).toBeEnabled();
});

test('form feedback, dismiss, lesson unlock and accordion work', async ({
  page,
}) => {
  await page.goto('/components');
  await page.getByRole('button', { name: 'Закрыть уведомление' }).click();
  await expect(
    page.getByText('Пример сохранён', { exact: true }),
  ).not.toBeVisible();
  await page.getByRole('button', { name: 'Проверить форму' }).click();
  await expect(
    page.getByRole('textbox', { name: 'Имя ученика' }),
  ).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('textbox', { name: 'Имя ученика' }).fill('Айжан');
  await page.getByRole('button', { name: 'Проверить форму' }).click();
  await expect(
    page.getByText('Форма заполнена', { exact: true }),
  ).toBeVisible();
  const quiz = page.getByRole('button', { name: /Проверьте себя/ });
  await expect(quiz).toBeDisabled();
  await page.getByRole('button', { name: 'Отметить урок пройденным' }).click();
  await expect(quiz).toBeEnabled();
  await quiz.click();
  await expect(quiz).toHaveAttribute('aria-current', 'step');
  await page.getByRole('button', { name: 'Отметить урок пройденным' }).click();
  await expect(
    page.getByRole('progressbar', { name: 'Прогресс учебного плана' }),
  ).toHaveAttribute('value', '3');
  await page.getByText('Как считается прогресс?', { exact: true }).click();
  await expect(
    page.getByText('Прогресс — доля завершённых уроков.', { exact: false }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('brand selection and reduced motion are applied to custom controls', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/components');
  const checked = page.getByRole('radio', { name: '20', exact: true });
  await checked.check();
  const appearance = await checked.evaluate((input) => {
    const label = input.closest('label');
    const mark = input.nextElementSibling;
    if (!label || !mark) throw new Error('Missing custom control');
    return {
      background: getComputedStyle(label).backgroundColor,
      color: getComputedStyle(label).color,
      radius: getComputedStyle(label).borderRadius,
      edge: getComputedStyle(label).borderBottomWidth,
      transition: getComputedStyle(mark).transitionDuration,
    };
  });
  expect(appearance).toEqual({
    background: 'rgb(232, 247, 252)',
    color: 'rgb(8, 101, 129)',
    radius: '14px',
    edge: '4px',
    transition: '0s',
  });
});
