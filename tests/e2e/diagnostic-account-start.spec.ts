import { expect, test } from '../fixtures/platform-test';

for (const identity of ['student', 'email']) {
  test(`signed-in ${identity} starts using the account without the guest form`, async ({
    page,
    context,
  }) => {
    await context.addCookies([
      {
        name: 'mental_auth_demo',
        value: identity,
        domain: '127.0.0.1',
        path: '/',
      },
    ]);
    await page.addInitScript(() => {
      localStorage.setItem(
        'mental-guest-id',
        '3b2e4fa8-4b9c-4b95-9b8a-e9a903b1173c',
      );
    });
    const leadRequests: string[] = [];
    const activeGuestHeaders: string[] = [];
    context.on('request', (request) => {
      if (request.url().endsWith('/trial/start'))
        leadRequests.push(request.url());
      const guestHeader = request.headers()['x-guest-id'];
      if (guestHeader && request.url().endsWith('/mock-exam/attempts/active'))
        activeGuestHeaders.push(guestHeader);
    });
    await page.goto('/probniki');
    const formats = page.getByRole('list', { name: 'Варианты пробника ОРТ' });
    await expect(formats.getByRole('listitem')).toHaveCount(2);
    await expect(formats.getByRole('listitem').first()).toContainText(
      '15 минут',
    );
    await expect(formats.getByRole('listitem').last()).toContainText(
      '150 вопросов',
    );
    await expect(
      page.getByRole('link', { name: 'История пробников' }),
    ).toHaveAttribute('href', '/progress#attempt-history');
    await formats
      .getByRole('link', { name: /Выбрать пробник.*Короткий/ })
      .click();
    await expect(
      page.getByText('Используем данные вашего аккаунта.'),
    ).toBeVisible();
    await expect(page.locator('main').getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('combobox')).toHaveCount(0);
    const started = page.waitForRequest(
      (request) =>
        request.method() === 'POST' &&
        request.url().endsWith('/mock-exam/attempts'),
    );
    await page
      .getByRole('button', { name: 'Начать пробник', exact: true })
      .click();
    const start = await started;
    expect(start.postDataJSON()).toEqual({ variant: 'short', locale: 'ru-KG' });
    expect(start.headers()['x-guest-id']).toBeUndefined();
    await expect(
      page.getByRole('heading', { name: 'Вопрос 1 из 4', exact: true }),
    ).toBeVisible();
    expect(leadRequests).toEqual([]);
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Вопрос 1 из 4', exact: true }),
    ).toBeVisible();
    const attemptUrl = page.url();
    await page.getByRole('link', { name: 'К пробникам' }).click();
    await expect(page).toHaveURL('/probniki');
    await expect(formats.getByRole('listitem').first()).toContainText(
      'Попытка в процессе',
    );
    await formats
      .getByRole('link', { name: /Продолжить пробник.*Короткий/ })
      .click();
    await expect(page).toHaveURL(attemptUrl);
    expect(activeGuestHeaders).toEqual([]);
    await page.goto('/ort?variant=short');
    await expect(
      page.getByRole('link', { name: 'Продолжить пробник' }),
    ).toBeVisible();
  });
}

test('a restricted account cannot start a guest attempt instead', async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: 'mental_auth_demo',
      value: 'pending',
      domain: '127.0.0.1',
      path: '/',
    },
  ]);
  await page.goto('/ort?variant=short');
  await expect(
    page.getByText(
      'Для занятий нужно согласие родителя. Обратитесь в поддержку, чтобы завершить подтверждение.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Начать пробник' }),
  ).toHaveCount(0);
  await expect(page.locator('main').getByRole('textbox')).toHaveCount(0);
});
