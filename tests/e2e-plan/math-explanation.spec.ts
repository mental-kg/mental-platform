import { test, expect } from '@playwright/test';

test('optional worked example preserves selection, resets on next question and fits 320px', async ({
  page,
}, info) => {
  await page.goto(
    '/homework?view=path&mission=fractions&item=plan-fraction-practice',
  );
  await page
    .getByRole('button', { name: 'Начать задание', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Начать практику', exact: true })
    .click();
  const help = page.getByRole('button', { name: 'Как решить такую задачу?' });
  await expect(help).toHaveAttribute('aria-expanded', 'false');
  await expect(
    page.getByRole('heading', { name: 'Разберём на примере' }),
  ).toBeHidden();
  await page.getByRole('radio', { name: '7', exact: true }).check();
  await help.focus();
  await page.keyboard.press('Enter');
  await expect(help).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.math-groups__dots span')).toHaveCount(18);
  await expect(
    page.locator('.math-groups__group[data-selected="true"]'),
  ).toHaveCount(2);
  await expect(page.locator('.math-explanation .katex .mfrac')).toBeVisible();
  await expect(
    page.getByRole('radio', { name: '7', exact: true }),
  ).toBeChecked();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.math-explanation__reveal')).toHaveCSS(
    'transition-duration',
    '0s',
  );
  if (info.project.name.includes('mobile'))
    await page.setViewportSize({ width: 320, height: 900 });
  await page.screenshot({
    path: `.impeccable/review/math-example-${info.project.name}.png`,
    animations: 'disabled',
    scale: 'css',
  });
  await page.locator('.math-explanation__conclusion').scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `.impeccable/review/math-example-bottom-${info.project.name}.png`,
    animations: 'disabled',
    scale: 'css',
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await help.click();
  await expect(help).toHaveAttribute('aria-expanded', 'false');
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await expect(page.getByText('Верно!', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await expect(help).toHaveAttribute('aria-expanded', 'false');
});

test('percent help uses a separate example and changes with the question', async ({
  page,
}) => {
  await page.goto(
    '/homework?view=path&mission=fractions&item=plan-percent-check',
  );
  await page
    .getByRole('button', { name: 'Начать задание', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Начать практику', exact: true })
    .click();
  const help = page.getByRole('button', { name: 'Как решить такую задачу?' });
  await help.click();
  await expect(page.locator('.math-explanation')).toContainText(
    'Тетрадь стоит',
  );
  await expect(page.locator('.math-explanation')).not.toContainText('800');
  await page.getByRole('radio', { name: '600 сомов', exact: true }).check();
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await expect(help).toHaveAttribute('aria-expanded', 'false');
  await help.click();
  await expect(page.locator('.math-explanation')).toContainText(
    'страниц прочитаны',
  );
  await expect(page.locator('.math-explanation')).not.toContainText('Тетрадь');
});
