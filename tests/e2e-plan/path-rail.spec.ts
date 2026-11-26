import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '../fixtures/platform-test';
import {
  installLearnReads,
  learningReads,
  learningPath,
  learnFixtureQuestion,
  testLearnSession,
} from '../fixtures/learning-path';

const rail = (page: Page) => page.locator('.path-rail-cards');
async function capture(page: Page, path: string) {
  await expect(
    rail(page).getByRole('heading', { name: 'Прогноз балла' }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await rail(page).screenshot({ path, animations: 'disabled' });
}
test('план открывает тему или сразу запускает её, ошибки запускают разбор', async ({
  page,
}, info) => {
  const reads = learningReads();
  const plan = reads['/learn/plan/today'] as { items: object[] };
  plan.items.push({ ...plan.items[0], key: 'same-unit-again' });
  await installLearnReads(page, reads);
  const session = testLearnSession({
    kind: 'practice',
    questions: [learnFixtureQuestion('rail-q', 'Число 8 чётное?')],
  });
  await page.route('**/auth-api/learn/units/math-u01/next', (route) =>
    route.fulfill({ json: session }),
  );
  await page.route('**/auth-api/learn/mistakes/practice', (route) =>
    route.fulfill({ json: { ...session, kind: 'mistakes' } }),
  );
  await page.goto('/path?subject=math');
  const row = rail(page).locator('.rail-list li');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('10 мин');
  await expect(
    rail(page).getByRole('heading', { name: 'Мои ошибки · 1' }),
  ).toBeVisible();
  await capture(page, info.outputPath('rail-normal.png'));
  const report = await new AxeBuilder({ page })
    .include('.path-rail-cards')
    .analyze();
  expect(report.violations).toEqual([]);
  await row.getByRole('link', { name: /Свойства чисел/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'Свойства чисел' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await row.getByRole('button', { name: 'Продолжить' }).click();
  await expect(
    page.getByRole('heading', { name: 'Число 8 чётное?' }),
  ).toBeVisible();
  await page.goto('/path?subject=math');
  await rail(page).getByRole('button', { name: 'Разобрать' }).click();
  await expect(
    page.getByRole('heading', { name: 'Число 8 чётное?' }),
  ).toBeVisible();
});
test('завершённый план, широкий прогноз и пустые ошибки', async ({
  page,
}, info) => {
  const reads = learningReads(undefined, undefined, { planDone: true });
  reads['/learn/mistakes'] = { groups: [] };
  reads['/learn/forecast'] = {
    estimate: { lower: 0, upper: 175, official: false, notice: 'Оценка' },
    history: [],
    focusUnits: [],
  };
  await installLearnReads(page, reads);
  await page.goto('/path?subject=math');
  await expect(rail(page).getByText('Цель выполнена')).toBeVisible();
  await expect(
    rail(page).getByRole('heading', { name: 'Ошибок нет' }),
  ).toBeVisible();
  await expect(rail(page).getByText('0–175')).toHaveCount(0);
  await expect(rail(page).getByText(/ещё несколько заданий/i)).toBeVisible();
  await expect(
    rail(page).getByRole('link', { name: 'Пройти диагностику' }),
  ).toHaveCount(0);
  await capture(page, info.outputPath('rail-done.png'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(rail(page).locator('.pd-c').first()).toHaveCSS(
    'animation-name',
    'none',
  );
  const session = testLearnSession({
    kind: 'warmup',
    questions: [learnFixtureQuestion('rail-2', 'Число 6 чётное?')],
  });
  await page.route('**/auth-api/learn/practice/warmup', (route) =>
    route.fulfill({ json: session }),
  );
  await rail(page)
    .getByRole('button', { name: 'Ещё 5 минут разминки' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Число 6 чётное?' }),
  ).toBeVisible();
});
test('новичок может начать диагностику из панели, сбой ошибок допускает повтор', async ({
  page,
}, info) => {
  const reads = learningReads();
  reads['/learn/plan/today'] = {
    day: '2026-11-27',
    dailyMinutes: 30,
    plannedMinutes: 0,
    outlook: null,
    items: [],
  };
  reads['/learn/forecast'] = {
    estimate: { lower: 0, upper: 175, official: false, notice: 'Оценка' },
    history: [],
    focusUnits: [],
  };
  await installLearnReads(page, reads);
  await page.route('**/auth-api/learn/diagnostic/result', (route) =>
    route.fulfill({
      status: 404,
      json: { error: { code: 'learn_diagnostic_not_found' } },
    }),
  );
  let recovered = false;
  await page.route('**/auth-api/learn/mistakes', (route) =>
    recovered
      ? route.fulfill({ json: { groups: [] } })
      : route.fulfill({
          status: 400,
          json: { error: { code: 'learn_bad_request' } },
        }),
  );
  await page.goto('/path?subject=math');
  await expect(
    rail(page).getByRole('link', { name: 'Пройти диагностику' }),
  ).toHaveCount(2);
  await expect(
    rail(page).getByRole('button', { name: 'Повторить' }),
  ).toBeVisible();
  await capture(page, info.outputPath('rail-insufficient-error.png'));
  recovered = true;
  await rail(page).getByRole('button', { name: 'Повторить' }).click();
  await expect(
    rail(page).getByRole('heading', { name: 'Ошибок нет' }),
  ).toBeVisible();
  await rail(page)
    .getByRole('link', { name: 'Пройти диагностику' })
    .first()
    .click();
  await expect(page).toHaveURL(/\/path\/diagnostic/);
});
test('дата ОРТ раскрывается, Escape и клик снаружи закрывают её', async ({
  page,
}, info) => {
  await page.goto('/path?subject=math');
  const trigger = page
    .getByRole('button', { name: 'До ОРТ 74 дня' })
    .filter({ visible: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'До ОРТ' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('ОРТ через 74 дня')).toBeVisible();
  await dialog.screenshot({ path: info.outputPath('rail-exam.png') });
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.mouse.click(2, 150);
  await expect(dialog).toBeHidden();
});

test('панель показывает подтверждённый шаг после возврата и сохраняет состояние после reload', async ({
  page,
}, info) => {
  const reads = learningReads();
  const plan = reads['/learn/plan/today'] as {
    items: Record<string, unknown>[];
    plannedMinutes: number;
  };
  const first = plan.items[0];
  if (!first) throw new Error('Missing plan fixture');
  first.minutes = 4;
  first.reasonCode = 'continue';
  plan.items = [
    {
      ...first,
      key: 'warmup',
      kind: 'review_mix',
      status: 'done',
      minutes: 3,
      unitSlug: null,
      subjectSlug: null,
      sectionSlug: null,
      step: null,
      reasonCode: 'review',
    },
    first,
    {
      ...first,
      key: 'analogies',
      unitSlug: 'analogies-u01',
      subjectSlug: 'analogies',
      sectionSlug: 'analogies-s1',
      minutes: 3,
      reasonCode: 'next_unit',
    },
    {
      ...first,
      key: 'grammar',
      unitSlug: 'grammar-u01',
      subjectSlug: 'grammar',
      sectionSlug: 'grammar-s1',
      minutes: 3,
      reasonCode: 'gap',
    },
  ];
  for (const [subject, title] of [
    ['analogies', 'Как решать аналогии'],
    ['grammar', 'Разделы языка и лексикология'],
  ] as const) {
    const path = learningPath(subject);
    const unit = path.sections[0]?.units[0];
    if (!unit) throw new Error('Missing subject fixture');
    unit.title = title;
    reads['/learn/subjects/' + subject + '/path'] = path;
  }
  plan.plannedMinutes = 13;
  await installLearnReads(page, reads);
  await page.route('**/auth-api/learning/goals', (route) =>
    route.fulfill({
      json: {
        revision: 1,
        mainTargetScore: 180,
        subjectTargets: {},
        examDate: '2027-02-09',
        dailyMinutes: 25,
        updatedAt: null,
        notice: '',
      },
    }),
  );
  const session = testLearnSession({
    kind: 'practice',
    questions: [learnFixtureQuestion('rail-finish', 'Число 6 чётное?')],
  });
  await page.route('**/auth-api/learn/units/math-u01/next', (route) =>
    route.fulfill({ json: session }),
  );
  await page.route('**/auth-api/learn/sessions/' + session.id, (route) =>
    route.fulfill({ json: session }),
  );
  await page.route(
    '**/auth-api/learn/sessions/' + session.id + '/answers',
    (route) =>
      route.fulfill({
        json: {
          itemId: 'rail-finish',
          sequence: 1,
          isCorrect: true,
          feedback: {
            itemId: 'rail-finish',
            isCorrect: true,
            correctAnswer: 'А',
            explanation: null,
            solution: '6 делится на 2.',
            mistake: null,
          },
          similar: null,
        },
      }),
  );
  await page.route(
    '**/auth-api/learn/sessions/' + session.id + '/finish',
    (route) => {
      first.status = 'done';
      return route.fulfill({
        json: {
          id: session.id,
          kind: 'practice',
          total: 1,
          correct: 1,
          passed: true,
          unitState: 'learning',
          sectionState: null,
        },
      });
    },
  );
  await page.goto('/path?subject=math');
  await expect(rail(page).getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '3',
  );
  await rail(page).getByRole('button', { name: 'Продолжить' }).click();
  await page.getByRole('radio', { name: /Чётное/ }).check();
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Завершить занятие', exact: true })
    .click();
  await page.getByRole('link', { name: 'К пути', exact: true }).last().click();
  await expect(rail(page).getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '7',
  );
  await expect(rail(page).locator('.rail-just-done')).toHaveCount(1);
  await capture(page, info.outputPath('rail-mixed.png'));
  await page.reload();
  await expect(rail(page).getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '7',
  );
  await expect(rail(page).locator('.rail-just-done')).toHaveCount(0);
});
