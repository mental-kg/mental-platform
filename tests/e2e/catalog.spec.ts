import { expect, test, type Page } from '../fixtures/diagnostic-test';
test.use({ storageState: { cookies: [], origins: [] } });
async function start(page: Page, variant = 'short') {
  await page.goto(`/ort?variant=${variant}`);
  await page
    .getByRole('textbox', { name: 'Имя и фамилия' })
    .fill('Тестовый Ученик');
  await page
    .getByRole('textbox', { name: 'Номер телефона' })
    .fill('+996700123456');
  await page.getByRole('textbox', { name: 'Школа' }).fill('Школа-гимназия №57');
  const region = page.getByRole('combobox', { name: 'Регион' });
  const touch = await page.evaluate(
    () => window.matchMedia('(pointer: coarse)').matches,
  );
  if (touch) await region.tap();
  else await region.click();
  const bishkek = page.getByRole('option', { name: 'Бишкек', exact: true });
  if (touch) await bishkek.tap();
  else await bishkek.click();
  await expect(region).toContainText('Бишкек');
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
  await expect(
    page.getByRole('button', { name: 'Сообщить об ошибке' }),
  ).toHaveCount(0);
}
test('two guest variants expose their real duration and profile requires consent', async ({
  page,
}) => {
  await page.goto('/ort');
  await expect(page.locator('.diagnostic-choice')).toHaveCount(2);
  await expect(page.locator('.diagnostic-choice--short')).toContainText(
    '19 минут',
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
  context,
}, testInfo) => {
  test.setTimeout(60_000);
  await start(page);
  const questionCard = page.getByRole('region', { name: 'Задание' });
  const next = questionCard.getByRole('button', {
    name: 'Дальше',
    exact: true,
  });
  const completeSection = questionCard.getByRole('button', {
    name: 'Завершить раздел',
    exact: true,
  });
  await expect(completeSection).toHaveCount(0);
  await expect(
    page.locator('.diagnostic-exam-actions').getByRole('button'),
  ).toHaveText('Завершить пробник');
  for (let section = 0; section < 5; section++) {
    for (let question = 0; question < 4; question++) {
      if (section === 0 && question === 3) {
        await expect(next).toHaveCount(0);
        await expect(completeSection).toBeDisabled();
      }
      await page.getByRole('radio').nth(1).check();
      await expect(page.locator('.diagnostic-save')).toHaveText(
        'Ответы сохранены',
      );
      if (section === 0 && question === 0) {
        await page.reload();
        await expect(page.getByRole('radio').nth(1)).toBeChecked();
      }
      if (section === 3 && question === 0) {
        const toText = page.getByRole('button', {
          name: 'К тексту',
          exact: true,
        });
        const toQuestion = page.getByRole('button', {
          name: 'К вопросу',
          exact: true,
        });
        const mobileReading = await page.evaluate(
          () => window.matchMedia('(max-width: 640px)').matches,
        );
        if (mobileReading) {
          await expect(toText).toBeVisible();
          await toText.click();
          await expect(
            page.getByRole('article', { name: 'Текст для чтения' }),
          ).toBeFocused();
          await toQuestion.click();
          await expect(
            page.getByRole('heading', { name: 'Вопрос 1 из 4', exact: true }),
          ).toBeFocused();
        } else {
          await expect(toText).toHaveCount(0);
          await expect(toQuestion).toHaveCount(0);
        }
        await page.screenshot({
          path: testInfo.outputPath('reading-layout.png'),
          fullPage: true,
        });
      }
      if (question < 3) {
        await next.click();
        await expect(
          page.getByRole('heading', {
            name: `Вопрос ${String(question + 2)} из 4`,
            exact: true,
          }),
        ).toBeVisible();
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      }
    }
    if (section === 0) {
      let releaseRequest = () => {};
      const requestHeld = new Promise<void>((resolve) => {
        releaseRequest = resolve;
      });
      await context.route('**/sections/*/complete', async (route) => {
        await requestHeld;
        await route.fulfill({ status: 503, json: {} });
      });
      await completeSection.click();
      const transition = page.getByRole('status', {
        name: 'Переходим к следующему разделу',
      });
      await expect(transition).toBeVisible();
      await expect(transition.getByRole('img', { name: 'Мики' })).toBeVisible();
      await expect(transition).toContainText('Загружаем следующий раздел…');
      await expect(transition).toHaveCSS('opacity', '1');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText('Подтверждаем завершение')).toHaveCount(0);
      await expect(questionCard).toHaveCount(0);
      await page.screenshot({
        path: testInfo.outputPath('section-transition.png'),
      });
      releaseRequest();
      await expect(transition).toHaveCount(0);
      await expect(page.getByRole('alert')).toBeVisible();
      await expect(page.getByText('Завершение не подтверждено')).toBeVisible();
      await context.unroute('**/sections/*/complete');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.getByRole('button', { name: 'Повторить завершение' }).click();
    } else if (section === 4) {
      let releaseResult = () => {};
      const resultHeld = new Promise<void>((resolve) => {
        releaseResult = resolve;
      });
      await context.route('**/attempts/*/result', async (route) => {
        await resultHeld;
        await route.fallback();
      });
      await completeSection.click();
      const resultTransition = page.getByRole('status', {
        name: 'Загружаем результат пробника',
      });
      await expect(resultTransition).toBeVisible();
      await expect(resultTransition).toContainText('Загружаем результат…');
      await expect(resultTransition).toHaveCSS('opacity', '1');
      await expect(
        page.getByRole('heading', { name: 'Ваш результат пробника' }),
      ).toHaveCount(0);
      releaseResult();
      await expect(resultTransition).toHaveCount(0);
      await context.unroute('**/attempts/*/result');
    } else {
      await completeSection.click();
    }
    if (section < 4) {
      await expect(
        page.getByRole('heading', { name: 'Вопрос 1 из 4', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    }
  }
  await expect(page).toHaveURL(/\/ort\/result\//);
  await expect(page.locator('.diagnostic-result')).toHaveAttribute(
    'data-revealed',
    'true',
  );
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
    'Ответы на устройстве · ждём сеть',
  );
  await page.getByRole('radio').nth(1).check();
  await context.setOffline(false);
  await expect(page.locator('.diagnostic-save')).toHaveText('Ответы сохранены');
  await page.reload();
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
  await page.goto('/ort');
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
test('offline finish is queued and reconnect confirms the result without another click', async ({
  page,
  context,
}) => {
  await start(page);
  await context.setOffline(true);
  await page.getByRole('radio').first().check();
  await expect(
    page.getByText('Связь прервалась', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Дальше', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 2 из 4', exact: true }),
  ).toBeVisible();
  await page.getByRole('radio').nth(1).check();
  await expect(page.locator('.diagnostic-save')).toHaveText(
    'Ответы на устройстве · ждём сеть',
  );
  await page
    .getByRole('button', { name: 'Завершить пробник', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Завершить и увидеть результат' })
    .click();
  await expect(
    page.getByText('Завершение не подтверждено', { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/ort\/exam\//);
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/ort\/result\//);
  await expect(
    page.getByRole('heading', { name: 'Ваш результат пробника' }),
  ).toBeVisible();
});
test('another tab cannot edit and server deadline advances the section', async ({
  page,
  context,
  diagnostic,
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
  diagnostic.expireActiveSection();
  await page.reload();
  await expect(
    page.getByRole('heading', {
      name: 'Математика · выбор ответа',
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.diagnostic-clock')).not.toHaveText('00:00');
});
