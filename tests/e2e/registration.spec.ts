import { expect, test, type Page } from '../fixtures/platform-test';

test.beforeEach(async ({ context, page }) => {
  await context.clearCookies({ name: 'mental_auth_demo' });
  // Never open the live landing from a registration test.
  await page.route('https://mental.kg/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<main>Лендинг</main>' }),
  );
});

/** Request bodies sent to the account API, by path. */
function sent(page: Page) {
  const bodies: Record<string, Record<string, unknown>[]> = {};
  page.on('request', (request) => {
    if (request.method() !== 'POST') return;
    const path = new URL(request.url()).pathname.replace('/auth-api', '');
    (bodies[path] ??= []).push(
      (request.postDataJSON() ?? {}) as Record<string, unknown>,
    );
  });
  return bodies;
}

const submit = (page: Page) =>
  page.getByRole('button', { name: 'Зарегистрироваться' }).click();

async function fill(page: Page, phone = '0700123456') {
  await page.getByLabel('Номер телефона').fill(phone);
  await page.getByLabel('Пароль', { exact: true }).fill('long-enough-1');
  await page.getByLabel('Повторите пароль').fill('long-enough-1');
  await page.getByLabel('Имя').fill('Айбек');
  await page.getByLabel('Класс').selectOption('11');
  await page.getByLabel('День', { exact: true }).selectOption('1');
  await page.getByLabel('Месяц', { exact: true }).selectOption('5');
  await page.getByLabel('Год', { exact: true }).selectOption('2008');
  await page.getByLabel(/Согласен\(на\) на обработку/).check();
}

test('the signup link on the login page opens the platform registration form', async ({
  page,
}) => {
  await page.goto('/homework');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await page
    .getByRole('link', { name: /Нет аккаунта\? Зарегистрироваться/ })
    .click();
  await expect(page).toHaveURL((url) => url.pathname === '/register');
  await expect(
    page.getByRole('heading', { name: 'Создать аккаунт' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'По телефону', pressed: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Уже есть аккаунт\? Войти/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Политика конфиденциальности' }),
  ).toBeVisible();
});

test('a new student registers by phone in one step and enters the platform', async ({
  page,
}) => {
  const bodies = sent(page);
  await page.goto('/register');
  await fill(page);
  await submit(page);
  await expect(page).toHaveURL((url) => url.pathname === '/path');
  expect(bodies['/auth/register/start']).toEqual([
    { phone: '+996700123456', birth_date: '2008-05-01' },
  ]);
  expect(bodies['/auth/register/verify']).toBeUndefined();
  expect(bodies['/auth/register/complete']).toEqual([
    {
      token: 'demo-registration-token-1234567890',
      password: 'long-enough-1',
      name: 'Айбек',
      grade: 11,
      goal: 'Подготовиться к ОРТ',
      subjects: ['math', 'russian_language'],
      consent_version: 'demo-consent-1',
    },
  ]);
});

test('after registering, one dialog says the free trial ends and is shown once', async ({
  page,
}) => {
  await page.goto('/register');
  await fill(page);
  await submit(page);
  await expect(page).toHaveURL((url) => url.pathname === '/path');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('бесплатно');
  await expect(dialog).toContainText('закончится');
  await expect(dialog.getByRole('button')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Начать заниматься' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('empty fields are named and nothing is sent', async ({ page }) => {
  const bodies = sent(page);
  await page.goto('/register');
  await submit(page);
  await expect(page.getByText('Введите имя буквами.')).toBeVisible();
  await expect(page.getByText('Выберите класс.')).toBeVisible();
  await expect(
    page.getByText('Подтвердите согласие на обработку данных.'),
  ).toBeVisible();
  await expect(page.getByLabel('Номер телефона')).toBeFocused();
  expect(bodies['/auth/register/start']).toBeUndefined();
});

test('an occupied phone is named with a way to sign in', async ({ page }) => {
  const bodies = sent(page);
  await page.goto('/register?redirect=%2Fpremium');
  await fill(page, '0700000000');
  await submit(page);
  await expect(page.getByText('Этот номер уже зарегистрирован')).toBeVisible();
  // A second press must not spend another of the three starts per hour.
  await submit(page);
  await expect(page.getByText('Этот номер уже зарегистрирован')).toBeVisible();
  expect(bodies['/auth/register/start']).toHaveLength(1);
  await page.getByRole('link', { name: 'Войти в аккаунт' }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/login' &&
      url.searchParams.get('redirect') === '/premium',
  );
  await expect(page.getByLabel('Номер телефона')).toHaveValue(
    '+996 (700) 00-00-00',
  );
});

test('email registration asks for the code and names an occupied address', async ({
  page,
}) => {
  const bodies = sent(page);
  await page.goto('/register');
  await fill(page);
  await page.getByRole('button', { name: 'По почте' }).click();
  await page.getByLabel('Электронная почта').fill('taken@example.com');
  await submit(page);
  await page.getByLabel('Код подтверждения').fill('123456');
  await page.getByRole('button', { name: 'Подтвердить код' }).click();
  await expect(page.getByText('Эта почта уже зарегистрирована')).toBeVisible();
  await page.getByLabel('Электронная почта').fill('new@example.com');
  await submit(page);
  await page.getByLabel('Код подтверждения').fill('123456');
  await page.getByRole('button', { name: 'Подтвердить код' }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/path');
  expect(bodies['/auth/register/start']).toHaveLength(2);
});

test('the tariff return address and link subjects survive registration', async ({
  page,
}) => {
  const bodies = sent(page);
  await page.goto(
    '/register?redirect=%2Fpremium&subjects=math,kyrgyz_language,biology',
  );
  await fill(page);
  await submit(page);
  await expect(page).toHaveURL((url) => url.pathname === '/premium');
  expect(bodies['/auth/register/complete']?.[0]?.subjects).toEqual([
    'math',
    'kyrgyz_language',
    'biology',
  ]);
});

test('invalid subjects and external redirects are ignored', async ({
  page,
}) => {
  const bodies = sent(page);
  await page.goto(
    '/register?subjects=math,unknown&redirect=https%3A%2F%2Fevil.example',
  );
  await fill(page);
  await submit(page);
  await expect(page).toHaveURL((url) => url.pathname === '/path');
  expect(bodies['/auth/register/complete']?.[0]?.subjects).toEqual([
    'math',
    'russian_language',
  ]);
});

test('a questionnaire saved on the landing is attached to the new account', async ({
  page,
}) => {
  const bodies = sent(page);
  const id = '33333333-3333-4333-8333-333333333333';
  await page.route('**/auth-api/consultation', (route) =>
    route.fulfill({ json: { id, answers: {}, selection: {} } }),
  );
  await page.goto('/register');
  await fill(page);
  await submit(page);
  await expect(page).toHaveURL((url) => url.pathname === '/path');
  expect(bodies['/auth/register/complete']?.[0]?.consultation_id).toBe(id);
});

test('a stale questionnaire does not block the account', async ({ page }) => {
  const bodies = sent(page);
  await page.route('**/auth-api/consultation', (route) =>
    route.fulfill({ json: { id: '33333333-3333-4333-8333-333333333333' } }),
  );
  await page.route('**/auth-api/auth/register/complete', async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    if (body.consultation_id)
      await route.fulfill({
        status: 409,
        json: { error: { code: 'consultation_attempt_unavailable' } },
      });
    else await route.fallback();
  });
  await page.goto('/register');
  await fill(page);
  await submit(page);
  await expect(page).toHaveURL((url) => url.pathname === '/path');
  expect(bodies['/auth/register/complete']).toHaveLength(2);
});

test('a signed-in student goes to the requested page without the form', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    {
      name: 'mental_auth_demo',
      value: 'student',
      url: baseURL ?? 'http://127.0.0.1:4173',
    },
  ]);
  await page.goto('/register?redirect=%2Fpremium');
  await expect(page).toHaveURL((url) => url.pathname === '/premium');
});

test('existing child can finish parent consent without registering again', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    {
      name: 'mental_auth_demo',
      value: 'pending',
      url: baseURL ?? 'http://127.0.0.1:4173',
    },
  ]);
  await page.goto('/register?redirect=%2Fhomework');
  await expect(
    page.getByRole('heading', { name: 'Согласие родителя' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Согласие родителя' }),
  ).toBeVisible();
  await page.getByLabel('Телефон родителя').fill('+996700111222');
  await page.getByRole('button', { name: 'Отправить код родителю' }).click();
  await page.getByLabel('Код родителя').fill('123456');
  await page.getByLabel('Я ознакомился(-ась) с текстом согласия').check();
  await page.getByRole('button', { name: 'Подтвердить согласие' }).click();
  await expect(page).toHaveURL('/path');
});

test('session failure offers retry without treating an existing student as new', async ({
  page,
}) => {
  await page.route('**/auth-api/me', (route) =>
    route.fulfill({ status: 503, json: { error: { code: 'busy' } } }),
  );
  await page.goto('/register');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === '/register');
  await expect(page.getByRole('button', { name: 'Повторить' })).toBeVisible();
});
