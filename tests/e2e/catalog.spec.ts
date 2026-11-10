import { expect, test, type Page } from '@playwright/test';
test.use({ storageState: { cookies: [], origins: [] } });
async function start(page: Page, variant = 'short') {
  await page.goto(`/ort?variant=${variant}`);
  await page
    .getByRole('textbox', { name: 'Имя и фамилия' })
    .fill('Тестовый Ученик');
  await page
    .getByRole('textbox', { name: 'Номер телефона' })
    .fill('+996700123456');
  await page.getByRole('textbox', { name: 'Номер школы' }).fill('12');
  await page.getByRole('combobox', { name: 'Регион' }).selectOption('bishkek');
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: 'Начать пробник', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: variant === 'short' ? 'Вопрос 1 из 4' : 'Вопрос 1 из 30',
      exact: true,
    }),
  ).toBeVisible();
}
test('two guest variants expose their real duration and profile requires consent', async ({
  page,
}) => {
  await page.goto('/probniki');
  await expect(page.locator('.diagnostic-choice')).toHaveCount(2);
  await expect(page.locator('.diagnostic-choice--short')).toContainText(
    '15 минут',
  );
  await expect(page.locator('.diagnostic-choice--full')).toContainText(
    '150 вопросов',
  );
  await page.getByRole('link', { name: 'Выбрать короткий' }).click();
  await page
    .getByRole('button', { name: 'Начать пробник', exact: true })
    .click();
  await expect(page.getByText('Введите имя и фамилию.')).toBeVisible();
  await expect(
    page.getByText('Подтвердите согласие, чтобы начать пробник.'),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('short exam resumes answers after reload, completes all sections and shows server result', async ({
  page,
}) => {
  await start(page);
  for (let section = 0; section < 5; section++) {
    for (let question = 0; question < 4; question++) {
      await page.getByRole('radio').nth(1).check();
      await expect(page.locator('.diagnostic-save')).toHaveText(
        'Ответы сохранены',
      );
      if (section === 0 && question === 0) {
        await page.reload();
        await expect(page.getByRole('radio').nth(1)).toBeChecked();
      }
      if (question < 3)
        await page.getByRole('button', { name: 'Дальше', exact: true }).click();
    }
    await page
      .getByRole('button', { name: 'Завершить раздел', exact: true })
      .click();
    if (section < 4)
      await expect(
        page.getByRole('heading', { name: 'Вопрос 1 из 4', exact: true }),
      ).toBeVisible();
  }
  await expect(page).toHaveURL(/\/ort\/result\//);
  await expect(
    page.getByRole('heading', { name: 'Ваш результат пробника' }),
  ).toBeVisible();
  await expect(page.locator('.diagnostic-result-summary')).toContainText('245');
  await expect(page.locator('.diagnostic-section-results > div')).toHaveCount(
    5,
  );
  await page.reload();
  await expect(page.locator('.diagnostic-result-summary')).toContainText('245');
});
test('full exam uses 30 questions, queues offline changes and safely finishes once', async ({
  page,
  context,
}) => {
  await start(page, 'full');
  const url = page.url();
  await context.setOffline(true);
  await page.getByRole('radio').first().check();
  await expect(page.locator('.diagnostic-save')).toHaveText(
    'Ожидает подключения',
  );
  await page.getByRole('radio').nth(1).check();
  await context.setOffline(false);
  await expect(page.locator('.diagnostic-save')).toHaveText('Ответы сохранены');
  await page.reload();
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
  await page.goto('/probniki');
  await page.getByRole('link', { name: 'Продолжить пробник' }).click();
  await expect(page).toHaveURL(url);
  await page
    .getByRole('button', { name: 'Завершить пробник', exact: true })
    .click();
  await page.getByRole('button', { name: 'Вернуться к вопросам' }).click();
  await expect(page).toHaveURL(url);
  await page
    .getByRole('button', { name: 'Завершить пробник', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Завершить и увидеть результат' })
    .click();
  await expect(page).toHaveURL(/\/ort\/result\//);
  await expect(page.locator('.diagnostic-result-summary')).toContainText('149');
});
test('another tab cannot edit and server deadline advances the section', async ({
  page,
  context,
}) => {
  await start(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(
    other.getByText(
      'Пробник уже открыт в другой вкладке. Закройте её и обновите страницу.',
    ),
  ).toBeVisible();
  await other.close();
  await page.evaluate(() => {
    const raw = localStorage.getItem('mental-diagnostic-mock-server');
    if (!raw) throw new Error('Missing mock state');
    const state = JSON.parse(raw) as {
      attempts: Record<string, { sections: { deadline_at: string | null }[] }>;
    };
    const section = Object.values(state.attempts)[0]?.sections[0];
    if (section)
      section.deadline_at = new Date(Date.now() - 1000).toISOString();
    localStorage.setItem(
      'mental-diagnostic-mock-server',
      JSON.stringify(state),
    );
  });
  await page.reload();
  await expect(
    page.getByRole('heading', {
      name: 'Математика · выбор ответа',
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.diagnostic-clock')).not.toHaveText('00:00');
});
