import { expect, test } from '@playwright/test';

test('Miki playground exposes all states and respects reduced motion', async ({
  page,
}, info) => {
  await page.goto('/dev/miki');
  const playground = page.getByTestId('miki-playground');
  const mascot = playground.getByRole('img', { name: 'Мики' });
  await expect(playground.getByRole('button')).toHaveCount(21);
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
  await expect(mascot).toHaveAttribute('data-paused', 'true');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath('miki-playground.png'),
    fullPage: true,
  });
});
