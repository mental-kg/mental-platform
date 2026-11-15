import { expect, test } from '../fixtures/diagnostic-test';

test.use({ storageState: { cookies: [], origins: [] } });

test('navbar shows real destinations, active state and an accessible menu', async ({
  page,
}) => {
  await page.goto('/ort');
  const header = page.locator('.app-header');
  const mainNav = page.getByRole('navigation', { name: 'Основная навигация' });
  const visibleBrand = header.locator(
    '.brand-logo:visible, .brand-mascot:visible',
  );
  await expect(visibleBrand).toHaveCount(1);
  const iconLoaded = await visibleBrand.evaluate(
    (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
  );
  expect(iconLoaded).toBe(true);
  await expect(header.locator('.header-cta svg')).toHaveCount(0);
  if (await mainNav.isVisible()) {
    await expect(mainNav.locator('svg')).toHaveCount(0);
    await expect(
      mainNav.getByRole('link', { name: 'Пробные экзамены' }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      header.getByRole('link', { name: 'Оформить подписку' }),
    ).toHaveAttribute('href', 'https://www.mental.kg/ru#pricing');
  }
  await expect(page.getByText('Гостевой доступ')).toHaveCount(0);
  await expect(page.getByText('Каталог курсов')).toHaveCount(0);

  const menuButton = page.getByRole('button', { name: 'Открыть меню' });
  const menu = page.getByRole('navigation', {
    name: 'Дополнительная навигация',
  });
  if (await mainNav.isVisible()) {
    await expect(menuButton).toBeHidden();
    await page
      .getByRole('navigation', { name: 'Основная навигация' })
      .getByRole('link', { name: 'Пробные экзамены' })
      .click();
  } else {
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole('link', { name: 'Оформить подписку' }),
    ).toHaveAttribute('href', 'https://www.mental.kg/ru#pricing');
    await expect(
      page.getByRole('button', { name: 'Закрыть меню' }),
    ).toHaveAttribute('aria-expanded', 'true');
    await menu.getByRole('link', { name: 'Пробные экзамены' }).focus();
    await page.getByRole('button', { name: 'Закрыть меню' }).click();
    await expect(menu).not.toBeVisible();
    await menuButton.click();
    await page.keyboard.press('Escape');
    await expect(menu).not.toBeVisible();
    await expect(menuButton).toBeFocused();

    await menuButton.click();
    await menu.getByRole('link', { name: 'Пробные экзамены' }).click();
  }
  await expect(page).toHaveURL(/\/ort\/?$/);
  await page.getByRole('link', { name: 'Выбрать полный' }).click();
  await expect(page).toHaveURL(/\/ort\?variant=full$/);
  await expect(page.getByText('Авторский тренировочный вариант')).toHaveCount(
    0,
  );
  await expect(
    page.getByRole('navigation', { name: 'Навигация в подвале' }),
  ).toBeVisible();
  await expect(menu).not.toBeVisible();
  if (await mainNav.isVisible())
    await expect(
      mainNav.getByRole('link', { name: 'Пробные экзамены' }),
    ).toHaveAttribute('aria-current', 'page');

  await page.evaluate(() => {
    window.scrollTo(0, 500);
  });
  await expect
    .poll(() =>
      header.evaluate((element) => element.getBoundingClientRect().top),
    )
    .toBe(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(header.locator('.brand-logo')).toBeHidden();
  await expect(header.locator('.brand-mascot')).toBeVisible();
  expect(
    await header
      .locator('.brand-mascot')
      .evaluate(
        (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
      ),
  ).toBe(true);
});
