import { expect, test } from '@playwright/test';
import {
  archivedLesson,
  expired,
  noSubscription,
  paid,
  practiceQuestionId,
  publishedTariffs,
  rolloutAttemptId,
  rolloutBackend,
  rolloutNow,
  scoreAttempts,
  selectedUnitTitle,
  trial,
} from '../fixtures/account-rollout';

const resultPath = '/ort/result/' + rolloutAttemptId;
const practicePath = '/practice?attempt=' + rolloutAttemptId;

for (const [subscription, heading] of [
  [trial, 'Продолжайте подготовку без перерыва'],
  [paid, 'У вас Pro'],
  [expired, 'Пробный период закончился'],
  [noSubscription, 'Готовьтесь к ОРТ с подпиской'],
] as const) {
  test(
    'Premium shows the server state ' + subscription.status,
    async ({ page }) => {
      const api = await rolloutBackend(page, { subscription });
      await page.goto('/premium');
      await expect(
        page.getByRole('heading', { name: heading, exact: true }),
      ).toBeVisible();
      if (subscription === paid) {
        await expect(
          page.getByText('Pro до 20 ноября', { exact: true }),
        ).toBeVisible();
      } else {
        await expect(
          page.getByRole('button', { name: /Оплатить/ }),
        ).toBeDisabled();
      }
      if (subscription === trial) {
        await expect
          .poll(() => JSON.stringify(api.events), { timeout: 8000 })
          .toContain('"reason":"trial"');
        expect(JSON.stringify(api.events)).toContain('"name":"paywall_view"');
        expect(JSON.stringify(api.events)).not.toContain('example.test');
      }
    },
  );
}

test('trial reminder can be dismissed for the server day and does not enter practice', async ({
  page,
}) => {
  await rolloutBackend(page, {
    subscription: { ...trial, daysLeft: 1, secondsLeft: 86400 },
  });
  await page.goto(practicePath);
  await expect(page.getByText('Найдите треть от 24.')).toBeVisible();
  await expect(page.locator('.subscription-banner')).toHaveCount(0);
  await page.goto('/');
  const banner = page.getByRole('complementary', {
    name: 'Пробный период',
    exact: true,
  });
  await expect(banner).toContainText('через 1 день');
  const upgrade = page.locator('.home-upgrade').first();
  await expect(upgrade).toHaveAttribute('data-urgent', 'true');
  await expect(upgrade).toHaveText('Пробный период: 1 день');
  await page.getByRole('button', { name: 'Закрыть напоминание' }).click();
  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Не теряй темп перед ОРТ' }),
  ).toContainText('Остался 1 день');
  await expect(banner).toHaveCount(0);
});

test('home keeps its next action when the subscription endpoint returns 500', async ({
  page,
}) => {
  await rolloutBackend(page, { hasTask: true });
  await page.route('**/auth-api/subscription', (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto('/');
  await expect(page.getByText('Не удалось загрузить подписку.')).toBeVisible({
    timeout: 10_000,
  });
  const next = page.locator('.home-next');
  await expect(next.getByText(selectedUnitTitle)).toBeVisible();
  await expect(
    next.getByRole('button', { name: 'Продолжить', exact: true }),
  ).toBeEnabled();
});

test('enforced expired subscription closes homework and leaves exams and settings accessible', async ({
  page,
}) => {
  await rolloutBackend(page, { subscription: { ...expired, enforced: true } });
  await page.goto('/homework');
  await expect(
    page.getByRole('heading', { name: 'Пробный период закончился' }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: 'Пройти пробник', exact: true })
    .last()
    .click();
  await expect(
    page.getByRole('heading', { name: 'Пробные тесты', exact: true }),
  ).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Настройки' })).toBeVisible();
});

test('a learning 403 shows the wall even before the server status refresh', async ({
  page,
}) => {
  await rolloutBackend(page, { subscription: expired });
  await page.route('**/auth-api/learn/subjects/math/path', (route) =>
    route.fulfill({
      status: 403,
      json: { error: { code: 'subscription_required' } },
    }),
  );
  await page.goto('/');
  await expect(
    page.locator('.home-next').getByRole('link', { name: 'Посмотреть тарифы' }),
  ).toBeVisible();
  await page.goto('/homework');
  await expect(
    page.getByRole('heading', { name: 'Пробный период закончился' }),
  ).toBeVisible();
});

test('Premium lets the keyboard switch tariffs and handles rejected and capped promo quotes', async ({
  page,
}) => {
  await rolloutBackend(page);
  let promo: unknown;
  await page.route('**/auth-api/promo/quote', async (route) => {
    promo = route.request().postDataJSON() as unknown;
    if (JSON.stringify(promo).includes('EXPIRED')) {
      await route.fulfill({
        status: 422,
        json: { error: { code: 'promo_invalid' } },
      });
      return;
    }
    await route.fulfill({
      json: {
        base_price: '3000.00',
        final_price: '1800.00',
        discount_amount: '1200.00',
        applied_pct: '40',
        cap_pct: '40',
        capped: true,
        applied: [{ code: 'WINTER', discount_pct: '50' }],
      },
    });
  });
  await page.goto('/premium');
  const month = page.getByRole('radio', { name: /На месяц/ });
  await expect(month).toBeChecked();
  await month.focus();
  await month.press('ArrowDown');
  await expect(
    page.getByRole('radio', { name: /На три месяца/ }),
  ).toBeChecked();
  await month.check();
  await page.getByRole('button', { name: 'Есть промокод?' }).click();
  await page.getByLabel('Промокод').fill('EXPIRED');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(page.getByText(/Промокод недействителен/)).toBeVisible();
  await page.getByLabel('Промокод').fill('WINTER');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(page.getByText('Скидка по этому коду — 40%')).toBeVisible();
  expect(promo).toEqual({ base_price: 3000, promo_codes: ['WINTER'] });
  await expect(
    page.getByRole('button', { name: /Оплатить 1\s?800 сом/ }),
  ).toBeDisabled();
});

for (const [name, response] of [
  ['disabled', { ...publishedTariffs, promo_enabled: false }],
  ['old API', { items: publishedTariffs.items }],
] as const) {
  test('Premium hides promo controls when ' + name, async ({ page }) => {
    await rolloutBackend(page);
    await page.route('**/auth-api/tariffs', (route) =>
      route.fulfill({ json: response }),
    );
    await page.goto('/premium');
    await expect(page.getByRole('heading', { name: 'На месяц' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Есть промокод?' }),
    ).toHaveCount(0);
    await expect(page.getByLabel('Промокод')).toHaveCount(0);
  });
}

test('Premium explains a capped code with no discount', async ({ page }) => {
  await rolloutBackend(page);
  await page.route('**/auth-api/promo/quote', (route) =>
    route.fulfill({
      json: {
        base_price: '3000.00',
        final_price: '3000.00',
        discount_amount: '0.00',
        applied_pct: '0',
        cap_pct: '0',
        capped: true,
        applied: [{ code: 'WINTER', discount_pct: '50' }],
      },
    }),
  );
  await page.goto('/premium');
  await page.getByRole('button', { name: 'Есть промокод?' }).click();
  await page.getByLabel('Промокод').fill('WINTER');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(page.getByText('Этот код сейчас не даёт скидку')).toBeVisible();
  await expect(page.getByText(/0%/)).toHaveCount(0);
});

test('Premium renders the empty tariff list', async ({ page }) => {
  await rolloutBackend(page, { subscription: noSubscription });
  await page.route('**/auth-api/tariffs', (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.goto('/premium');
  await expect(page.getByText('Тарифы скоро появятся.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Оплатить/ })).toHaveCount(0);
});

for (const [state, options, cta, href] of [
  ['with a goal', { target: 180 }, 'Начать занятия по плану', '/path'],
  ['without a goal', {}, 'Указать цель', '/progress#learning-goals'],
  [
    'expired',
    { subscription: expired },
    'Открыть план с подпиской',
    '/premium',
  ],
  [
    'guest',
    { guest: true },
    'Получить план подготовки',
    'https://mental.kg/ru/consultation?attempt=' + rolloutAttemptId,
  ],
] as const) {
  test('result leads to the next step ' + state, async ({ page }) => {
    const api = await rolloutBackend(page, options);
    await page.goto(resultPath);
    await expect(
      page.getByRole('link', { name: cta, exact: true }),
    ).toHaveAttribute('href', href);
    if (state === 'with a goal') {
      await expect(
        page.getByText('До цели 52 балла', { exact: true }),
      ).toBeVisible();
      await expect
        .poll(() => JSON.stringify(api.events), { timeout: 8000 })
        .toContain('"name":"diagnostic_finish"');
      expect(JSON.stringify(api.events)).toContain('"value":128');
    }
    await expect(
      page.getByRole('button', { name: 'Сообщить об ошибке' }),
    ).toHaveCount(0);
    if (state === 'with a goal') {
      await page.route(
        '**/backend-api/mock-exam/attempts/*/reviews?*',
        (route) =>
          route.fulfill({
            json: {
              items: [
                {
                  question: {
                    id: 'math_compare-01',
                    type: 'choice',
                    stem: 'Сравните числа 4 и 6.',
                    options: [
                      { id: 'А', text: 'Первое больше' },
                      { id: 'Б', text: 'Второе больше' },
                    ],
                  },
                  outcome: 'incorrect',
                  correct_option_id: 'Б',
                  explanation: 'Число 6 больше числа 4.',
                },
              ],
              page: 1,
              total_pages: 1,
              locked_count: 0,
            },
          }),
      );
      await page.getByText('Разбор ответов', { exact: true }).click();
      await expect(page.getByText('Число 6 больше числа 4.')).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Сохранить задание' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Сообщить об ошибке' }),
      ).toBeVisible();
    }
  });
}

for (const [method, label, contact, input] of [
  ['phone', 'Номер телефона', '+996706123456', '+996 (706) 12-34-56'],
  [
    'email',
    'Электронная почта',
    'student@example.test',
    'student@example.test',
  ],
] as const) {
  test('password recovery completes for ' + method, async ({ page }) => {
    await rolloutBackend(page, { guest: true });
    let starts = 0;
    let verified = false;
    let resent = 0;
    const token = 'test-recovery-token';
    await page.route('**/auth-api/auth/password/reset/start', async (route) => {
      expect(route.request().postDataJSON()).toEqual({ [method]: contact });
      starts++;
      await route.fulfill(
        starts === 1
          ? { status: 429, headers: { 'Retry-After': '2' } }
          : { json: { reset_token: token, code_expires_in: 600 } },
      );
    });
    await page.route('**/auth-api/auth/resend', async (route) => {
      expect(route.request().postDataJSON()).toEqual({ token });
      resent++;
      await route.fulfill({ json: { status: 'sent' } });
    });
    await page.route(
      '**/auth-api/auth/password/reset/verify',
      async (route) => {
        const body = route.request().postDataJSON() as { code: string };
        verified = body.code === '123456';
        await route.fulfill(
          verified
            ? { json: { status: 'verified' } }
            : { status: 401, json: { error: { code: 'invalid_code' } } },
        );
      },
    );
    await page.route('**/auth-api/auth/password/reset/complete', (route) =>
      route.fulfill(
        verified ? { json: { status: 'password_changed' } } : { status: 409 },
      ),
    );
    await page.clock.install();
    await page.goto('/login');
    if (method === 'email')
      await page.getByRole('button', { name: 'По почте', exact: true }).click();
    await page.getByLabel(label).fill(contact);
    await page.getByRole('link', { name: 'Забыли пароль?' }).click();
    await expect(page.getByLabel(label)).toBeFocused();
    await page.getByRole('button', { name: 'Получить код' }).click();
    await expect(
      page.getByRole('button', { name: /Повторить через/ }),
    ).toBeDisabled();
    await page.clock.fastForward(2100);
    await page.getByRole('button', { name: 'Получить код' }).click();
    const code = page.getByLabel('Код подтверждения');
    await expect(code).toBeFocused();
    await page.getByRole('button', { name: /Изменить (номер|адрес)/ }).click();
    await expect(page.getByLabel(label)).toBeVisible();
    await page.getByRole('button', { name: 'Получить код' }).click();
    await code.fill('000000');
    await page.getByRole('button', { name: 'Подтвердить код' }).click();
    await expect(page.getByRole('alert')).toContainText(/код/i);
    await page.clock.fastForward(61_000);
    await page
      .getByRole('button', { name: 'Отправить код повторно', exact: true })
      .click();
    await expect.poll(() => resent).toBe(1);
    await code.fill('123456');
    await page.getByRole('button', { name: 'Подтвердить код' }).click();
    await expect(
      page.locator('input[autocomplete="new-password"]').first(),
    ).toBeFocused();
    await page
      .locator('input[autocomplete="new-password"]')
      .first()
      .fill('MyNewStudyKey35');
    await page.getByLabel('Повторите пароль').fill('MyNewStudyKey35');
    expect(page.url()).not.toContain(token);
    await page.getByRole('button', { name: 'Сохранить пароль' }).click();
    await expect(
      page.getByText('Пароль изменён', { exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel(label)).toHaveValue(input);
    expect(
      await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
    ).not.toContain(token);
    expect(page.url()).not.toContain('MyNewStudyKey35');
  });
}

test('saved practice appears in filtered bookmarks and can be removed', async ({
  page,
}) => {
  await rolloutBackend(page, { bank: [archivedLesson] });
  await page.goto(practicePath);
  await page.getByRole('button', { name: 'Сохранить задание' }).click();
  await expect(
    page.getByRole('button', { name: 'Убрать из сохранённых' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Открыть сохранённые' }).click();
  await expect(page.getByText('2 из 500')).toBeVisible();
  await expect(page.getByText('Материал больше недоступен')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Архивный урок' })).toHaveCount(
    0,
  );
  await page.getByRole('button', { name: 'Задания', exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'Доли и проценты' }),
  ).toHaveAttribute('href', '/library/math');
  await page.getByRole('button', { name: 'Убрать из сохранённых' }).click();
  await expect(page.getByText('1 из 500')).toBeVisible();
  await expect(page.getByText('Здесь пока пусто')).toBeVisible();
});

test('saved practice rolls back after a server error and explains the limit', async ({
  page,
}) => {
  const api = await rolloutBackend(page);
  await page.goto(practicePath);
  const button = page.getByRole('button', { name: 'Сохранить задание' });
  api.failSaving(500);
  await button.click();
  await expect(page.locator('.save-control').getByRole('alert')).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  api.failSaving(409, 'saved_limit_reached');
  await button.click();
  await expect(page.getByText(/Достигнут предел в 500/)).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await page.goto('/saved');
  await expect(
    page.getByRole('heading', { name: 'Пока ничего не сохранено' }),
  ).toBeVisible();
});

test('settings save separately and share the sound preference with practice', async ({
  page,
}) => {
  const api = await rolloutBackend(page);
  let fail = true;
  await page.route('**/auth-api/me', async (route) => {
    if (route.request().method() === 'PATCH' && fail) {
      fail = false;
      await route.fulfill({
        status: 422,
        json: { error: { code: 'validation_error' } },
      });
    } else await route.fallback();
  });
  await page.goto('/settings');
  await expect(
    page.getByRole('checkbox', { name: 'Напоминание о занятии' }),
  ).toBeDisabled();
  const name = page.getByLabel('Имя', { exact: true });
  await name.fill('Тестовая ученица');
  await page.getByRole('button', { name: 'Сохранить профиль' }).click();
  await expect(
    page.getByText('Проверьте имя, класс, цель и выбранные предметы.'),
  ).toBeVisible();
  await expect(name).toHaveValue('Тестовая ученица');
  await page.getByRole('button', { name: 'Сохранить профиль' }).click();
  await expect(
    page.getByText('Профиль сохранён', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '20 мин', exact: true }).click();
  await expect.poll(() => api.settings().daily_goal_minutes).toBe(20);
  await page.getByRole('checkbox', { name: 'Звуки в заданиях' }).click();
  await expect.poll(() => api.settings().sound).toBe(false);
  await page.goto(practicePath);
  await page.getByRole('button', { name: 'Включить звук' }).click();
  await expect.poll(() => api.settings().sound).toBe(true);
});

test('settings validates password, shows sessions, and ends all sessions on confirmation', async ({
  page,
}) => {
  await rolloutBackend(page);
  let attempt = 0;
  await page.route('**/auth-api/me/password', (route) =>
    route.fulfill(
      ++attempt === 1
        ? { status: 401, json: { error: { code: 'current_password_invalid' } } }
        : { json: { status: 'password_changed', other_sessions_ended: 1 } },
    ),
  );
  await page.goto('/settings');
  await page.getByText('Сменить пароль', { exact: true }).click();
  await page.getByLabel('Текущий пароль').fill('WrongPassword1');
  await page
    .locator('input[autocomplete="new-password"]')
    .first()
    .fill('MyNewStudyKey35');
  await page.getByLabel('Повторите пароль').fill('MyNewStudyKey35');
  await page.getByRole('button', { name: 'Сохранить пароль' }).click();
  await expect(page.getByText('Проверьте текущий пароль.')).toBeVisible();
  await page.getByLabel('Текущий пароль').fill('CurrentPassword1');
  await page.getByRole('button', { name: 'Сохранить пароль' }).click();
  await expect(page.getByText('Пароль изменён', { exact: true })).toBeVisible();
  await page.getByText('Активные сессии', { exact: true }).click();
  await expect(page.getByText('Текущий вход')).toBeVisible();
  await page.getByRole('button', { name: 'Выйти со всех устройств' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Выйти со всех устройств' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Войти в аккаунт' }),
  ).toBeVisible();
});

test('settings confirms an accepted deletion only after the typed confirmation', async ({
  page,
}) => {
  await rolloutBackend(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Удалить аккаунт и данные' }).click();
  const confirm = page.getByRole('button', {
    name: 'Отправить запрос на удаление',
  });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Введите слово «удалить»').fill('удалить');
  await expect(confirm).toHaveCSS('color', 'rgb(255, 255, 255)');
  await confirm.click();
  await expect(page.getByText('Запрос на удаление принят')).toBeVisible();
});

test('report retries with its draft and shows the accepted report in settings', async ({
  page,
}) => {
  await rolloutBackend(page, { answered: true });
  let report: { item_ref: string; text: string } | undefined;
  let calls = 0;
  await page.route('**/auth-api/complaints', async (route) => {
    if (route.request().method() === 'POST') {
      calls++;
      if (calls <= 1) {
        await route.fulfill({ status: 500 });
        return;
      }
      report = route.request().postDataJSON() as typeof report;
    }
    const item = report && {
      ...report,
      id: rolloutAttemptId,
      status: 'new',
      reply: null,
      created_at: rolloutNow,
      resolved_at: null,
    };
    await route.fulfill({
      json:
        route.request().method() === 'POST'
          ? item
          : { items: item ? [item] : [] },
    });
  });
  await page.goto(practicePath);
  await page.getByRole('button', { name: 'Сообщить об ошибке' }).click();
  const dialog = page.getByRole('dialog', { name: 'Сообщить об ошибке' });
  await dialog
    .getByRole('radio', { name: 'Опечатка или ошибка в тексте' })
    .check();
  const details = dialog.getByLabel('Подробнее (необязательно)');
  const comment = 'Проверьте условие.';
  await details.fill('а'.repeat(2100));
  await expect
    .poll(() => details.inputValue().then((value) => value.length))
    .toBeLessThan(2001);
  await details.fill(comment);
  await dialog.getByRole('button', { name: 'Отправить', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Повторить' })).toBeVisible();
  await expect(details).toHaveValue(comment);
  await dialog.getByRole('button', { name: 'Повторить' }).click();
  await expect(dialog.getByText(/Проверим задание/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Готово' }).click();
  expect(report).toEqual({
    item_ref: practiceQuestionId,
    text: 'Опечатка или ошибка в тексте. ' + comment,
  });
  await page.goto('/settings');
  await expect(page.getByText('Новое', { exact: true })).toBeVisible();
});

for (const count of [0, 1, 5]) {
  test(
    'progress charts ' + String(count) + ' completed attempts',
    async ({ page }) => {
      await rolloutBackend(page, {
        points: scoreAttempts(count),
        target: count === 5 ? 180 : null,
      });
      await page.goto('/progress');
      const chart = page.getByRole('region', { name: 'Путь к цели' });
      if (count === 0) {
        await expect(
          chart.getByRole('link', { name: 'Пройти пробник' }),
        ).toHaveAttribute('href', '/probniki');
        return;
      }
      const points = chart.getByRole('img', { name: /пробник.*балл/ });
      await expect(points).toHaveCount(count);
      await points.last().focus();
      await expect(chart.getByRole('status')).toContainText(
        String(90 + count * 12),
      );
      if (count === 1) {
        await expect(
          chart.getByRole('link', { name: 'Указать цель' }),
        ).toHaveAttribute('href', '/progress#learning-goals');
        await expect(
          chart.getByText(/Пройдите ещё один пробник/),
        ).toBeVisible();
      } else {
        await expect(
          chart.getByText('Цель 180 · до цели 30 баллов'),
        ).toBeVisible();
        await expect(chart.getByText('До ОРТ 15 дней')).toBeVisible();
        // Сравниваются только пробники одного вида: прошлый короткий был на два дня раньше.
        await expect(chart.getByText('+24 с прошлого пробника')).toBeVisible();
      }
    },
  );
}

test('a full guest result opens consultation without a short-attempt identifier', async ({
  page,
}) => {
  await rolloutBackend(page, { guest: true });
  await page.route(
    '**/backend-api/mock-exam/attempts/' + rolloutAttemptId,
    async (route) => {
      await route.fulfill({
        json: {
          id: rolloutAttemptId,
          variant: 'full',
          status: 'completed',
          revision: 1,
          server_now: new Date(rolloutNow).toISOString(),
          current_section_id: null,
          sections: [],
          answers: {},
          navigation: null,
        },
      });
    },
  );
  await page.goto(resultPath);
  await expect(
    page.getByRole('link', { name: 'Получить план подготовки', exact: true }),
  ).toHaveAttribute('href', 'https://mental.kg/ru/consultation');
});
