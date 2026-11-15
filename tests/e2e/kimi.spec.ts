import { expect, test } from '@playwright/test';

test('Kimi playground exposes all eight states and respects reduced motion', async ({
  page,
}, info) => {
  await page.goto('/dev/kimi');
  const playground = page.getByTestId('kimi-playground');
  const mascot = playground.getByRole('img', { name: 'Kimi — ИИ-тьютор' });
  await expect(playground.getByRole('button')).toHaveCount(8);
  for (const state of [
    'hello',
    'correct',
    'wrong',
    'celebrate',
    'thinking',
    'talking',
    'sleep',
    'idle',
  ]) {
    await playground.getByRole('button', { name: state, exact: true }).click();
    await expect(mascot).toHaveAttribute('data-state', state);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(mascot.locator('.k-root')).toHaveCSS('animation-name', 'none');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath('kimi-playground.png'),
    fullPage: true,
  });
});
