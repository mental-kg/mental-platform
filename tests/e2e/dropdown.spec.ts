import { expect, test } from '@playwright/test';

test('dropdown supports keyboard selection, typeahead, cancellation and disabled options', async ({
  page,
}) => {
  await page.goto('/components#dropdown');
  const subject = page.getByRole('combobox', { name: 'Предмет', exact: true });
  await subject.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Предмет' })).toBeVisible();
  await expect(page.getByRole('option', { name: /Физика/ })).toBeDisabled();
  await page.keyboard.press('End');
  await expect(
    page.getByRole('option', { name: /Практическая грамматика/ }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(subject).toContainText('Практическая грамматика');
  await expect(subject).toBeFocused();

  await subject.press('Enter');
  await expect(
    page.getByRole('option', { name: /Практическая грамматика/ }),
  ).toBeFocused();
  // Playwright's US keyboard map cannot emit Cyrillic keydown events.
  await page
    .getByRole('option', { name: /Практическая грамматика/ })
    .dispatchEvent('keydown', { key: 'М', code: 'KeyV' });
  await expect(page.getByRole('option', { name: /Математика/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(subject).toBeFocused();
  await expect(subject).toContainText('Практическая грамматика');

  await subject.click();
  await page.getByRole('option', { name: /Чтение и понимание/ }).click();
  await expect(subject).toContainText('Чтение и понимание');
  await subject.click();
  await page.mouse.click(5, 5);
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(subject).toBeFocused();
});

test('dropdown fits narrow viewports, scrolls long lists and exposes field states', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/components#dropdown');
  await expect(
    page.getByRole('combobox', { name: 'Учебная группа', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('combobox', { name: 'Доступные занятия' }),
  ).toBeDisabled();
  await expect(
    page.getByText('Нет доступных вариантов', { exact: true }),
  ).toBeVisible();
  const level = page.getByRole('combobox', { name: 'Уровень подготовки' });
  await expect(level).toHaveAttribute('aria-invalid', 'true');
  await expect(level).toHaveAccessibleDescription(
    'Выберите уровень, чтобы продолжить.',
  );
  await level.click();
  await page.getByRole('option', { name: 'Закрепляю знания' }).click();
  await expect(level).toHaveAttribute('aria-invalid', 'false');

  const practice = page.getByRole('combobox', { name: 'Номер задания' });
  await practice.click();
  const list = page.getByRole('listbox', { name: 'Номер задания' });
  await expect(list).toBeVisible();
  const bounds = await list.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Dropdown not rendered');
  expect(bounds.x).toBeGreaterThanOrEqual(16);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(304);
  expect(bounds.y).toBeGreaterThanOrEqual(16);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(724);
  await page.keyboard.press('End');
  await expect(
    page.getByRole('option', { name: 'Задание 30', exact: true }),
  ).toBeInViewport();
  await page.getByRole('option', { name: 'Задание 30', exact: true }).click();
  await expect(practice).toContainText('Задание 30');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('dropdown respects reduced motion and restores focus after selection', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/components#dropdown');
  const subject = page.getByRole('combobox', { name: 'Предмет', exact: true });
  await subject.click();
  await expect(page.getByRole('listbox')).toHaveCSS('animation-name', 'none');
  await page.getByRole('option', { name: /Чтение и понимание/ }).click();
  await expect(subject).toBeFocused();
  await expect(subject).toContainText('Чтение и понимание');
  await subject.press('Enter');
  await expect(
    page.getByRole('option', { name: /Чтение и понимание/ }),
  ).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('option', { name: /Математика/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(subject).toContainText('Математика');
});
