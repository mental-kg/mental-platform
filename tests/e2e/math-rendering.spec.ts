import { expect, test } from '@playwright/test';

test('math engine loads on demand; display math changes without moving the controls', async ({
  page,
}) => {
  const mathRequests: string[] = [];
  page.on('request', (request) => {
    if (/katex|math-formula/.test(request.url()))
      mathRequests.push(request.url());
  });
  await page.goto('/ort');
  await expect(
    page.getByRole('heading', { name: 'С чего начать подготовку к ОРТ?' }),
  ).toBeVisible();
  expect(mathRequests).toEqual([]);
  await page.goto('/components#math');
  const preview = page.locator('.catalog-math-preview');
  await expect(preview.locator('.katex-display')).toBeVisible();
  await expect(preview.locator('math')).toHaveAttribute('display', 'block');
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  expect(mathRequests.length).toBeGreaterThan(0);
  const next = page.getByRole('button', { name: 'Следующая формула' });
  await next.scrollIntoViewIfNeeded();
  const before = await next.boundingBox();
  await next.click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Пример 2 из 4' }),
  ).toBeVisible();
  await expect(preview.locator('annotation')).toHaveText(
    String.raw`\sum_{k=1}^{n} k = \frac{n(n+1)}{2}`,
  );
  const after = await next.boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  if (!before || !after) throw new Error('Missing formula control');
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  await next.click();
  await expect(preview.locator('mtable')).toHaveCount(1);
  await expect(page.locator('.math-error')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await next.click();
  await expect(preview.locator('.math-expression')).toHaveCSS(
    'animation-name',
    'none',
  );
});

test('math routes prepare local fonts before presenting formulas', async ({
  page,
}) => {
  await page.goto('/exam/math');
  await expect(page.locator('.math-expression').first()).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.fonts.check('16px KaTeX_Main') &&
        document.fonts.check('italic 16px KaTeX_Math'),
    ),
  ).toBe(true);
});
