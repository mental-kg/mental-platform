import {
  geometryDemoQuestions,
  geometryDemoReview,
} from '../fixtures/geometry-practice-fixture';
import { expect, test, type Page } from '@playwright/test';
import metadata from '../fixtures/diagnostic-metadata.json' with { type: 'json' };
import type { PracticeAttempt } from '../../src/pages/platform-home/model/practice/schema';
import { preferences, trial } from '../fixtures/account-rollout';
const firstId = '5c030a38-bb76-4e2d-827a-a6d4b79789de';
const secondId = '6c030a38-bb76-4e2d-827a-a6d4b79789de';
const now = '2026-11-10T12:00:00Z';
test('Miki greets once per session, sleeps and wakes on the home screen', async ({
  page,
}) => {
  await backend(page);
  await page.goto('/');
  const mascot = page.locator('.home-greeting .miki');
  await expect(mascot).toHaveAttribute('data-state', 'hello');
  await expect(mascot).toHaveAttribute('data-state', 'idle');
  await page.reload();
  await expect(mascot).toHaveAttribute('data-state', 'idle');
  await page.clock.install();
  await page.keyboard.press('Tab');
  await page.clock.fastForward(60_001);
  await expect(mascot).toHaveAttribute('data-state', 'sleep');
  await page.keyboard.press('Tab');
  await expect(mascot).toHaveAttribute('data-state', 'idle');
});

test('all daily goals celebrate only once per server day', async ({ page }) => {
  await backend(page);
  await page.route('**/auth-api/study-plan', (route) =>
    route.fulfill({
      json: {
        revision: 1,
        today: '2026-11-11',
        units: [],
        tasks: [
          {
            id: 'daily-complete',
            title: 'Задание дня',
            unitId: 'math',
            subject: 'math',
            kind: 'quiz',
            minutes: 5,
            due: '2026-11-11',
            status: 'mastered',
            body: '',
            questions: [],
          },
        ],
      },
    }),
  );
  await page.goto('/practice');
  const mascot = page.locator('.practice-daily .miki');
  await page
    .locator('.practice-daily .miki-companion')
    .scrollIntoViewIfNeeded();
  await expect(mascot).toHaveAttribute('data-state', 'celebrate');
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem('mental-kimi-daily-celebrated')),
    )
    .toBe('2026-11-11');
  await page.reload();
  await page
    .locator('.practice-daily .miki-companion')
    .scrollIntoViewIfNeeded();
  await expect(mascot).toHaveAttribute('data-state', 'idle');
});

async function backend(page: Page) {
  let profile = {
    name: 'Алия Тестовая',
    phone: null as string | null,
    email: 'a***@example.com',
    grade: 10,
    goal: 'Поступить в университет',
    subjects: ['math', 'english'],
    role: 'student',
    account_status: 'active',
    study_access: true,
  };
  let signedIn = true;
  let failPatch = false;
  let historyFail = false;
  let emptyHistory = false;
  let metadataUnavailable = false;
  let activeAttempt: unknown = null;
  let bankFail = false;
  let topicsFail = false;
  let bankSections = [{ section: 'math_compare', subject: 'math', count: 12 }];
  const patches: unknown[] = [];
  const goalsWrites: unknown[] = [];
  let goals = {
    revision: 0,
    mainTargetScore: null as number | null,
    subjectTargets: {} as Record<string, number>,
    examDate: null as string | null,
    dailyMinutes: null as number | null,
    updatedAt: null as string | null,
    notice: 'Цель — ориентир, а не гарантия официального результата.',
  };
  let practiceAttempt: PracticeAttempt | null = null;
  let settings = { ...preferences };
  const requests: { path: string; guest: string | undefined }[] = [];
  await page.route('**/auth-api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace('/auth-api', '');
    requests.push({ path, guest: req.headers()['x-guest-id'] });
    if (path === '/analytics/events') {
      await route.fulfill({ status: 202, json: { accepted: 1 } });
      return;
    }
    if (path === '/auth/logout') {
      signedIn = false;
      await route.fulfill({ status: 204 });
      return;
    }
    if (path === '/auth/login') {
      signedIn = true;
      profile = {
        ...profile,
        name: 'Бек Второй',
        email: 'b***@example.com',
        goal: 'Новая цель',
      };
      await route.fulfill({
        json: { account_status: 'active', study_access: true, role: 'student' },
      });
      return;
    }
    if (!signedIn) {
      await route.fulfill({
        status: 401,
        json: { error: { code: 'unauthorized' } },
      });
      return;
    }
    if (path === '/me') {
      if (req.method() === 'PATCH') {
        const body: unknown = req.postDataJSON();
        patches.push(body);
        if (failPatch) {
          await route.fulfill({
            status: 503,
            json: { error: { code: 'db_busy' } },
          });
          return;
        }
        profile = { ...profile, ...(body as Partial<typeof profile>) };
      }
      await route.fulfill({ json: profile });
      return;
    }
    if (path === '/subscription') {
      await route.fulfill({ json: trial });
      return;
    }
    if (path === '/me/settings') {
      if (req.method() === 'PATCH')
        settings = {
          ...settings,
          ...(req.postDataJSON() as Partial<typeof settings>),
        };
      await route.fulfill({ json: settings });
      return;
    }
    if (path === '/saved') {
      await route.fulfill({
        json: {
          items: [],
          used: 0,
          limit: 500,
          total: 0,
          page: 1,
          page_size: 20,
        },
      });
      return;
    }
    if (path === '/mock-exam/entitlements') {
      await route.fulfill({
        json: {
          access_level: 'free',
          capabilities: {},
          expires_at: null,
          server_now: now,
        },
      });
      return;
    }
    if (path === '/mock-exam/attempts/active') {
      await route.fulfill({ json: { attempt: activeAttempt } });
      return;
    }
    if (path === '/study-plan' && req.method() === 'GET') {
      await route.fulfill({
        json: { revision: 0, today: '2026-11-11', units: [], tasks: [] },
      });
      return;
    }
    if (path === '/learning/goals') {
      if (req.method() === 'PUT') {
        const body: unknown = req.postDataJSON();
        goalsWrites.push(body);
        if (
          !body ||
          typeof body !== 'object' ||
          !('revision' in body) ||
          body.revision !== goals.revision
        ) {
          await route.fulfill({
            status: 409,
            json: { error: { code: 'goals_version_conflict' } },
          });
          return;
        }
        goals = {
          ...goals,
          ...body,
          revision: goals.revision + 1,
          updatedAt: now,
        };
      }
      await route.fulfill({ json: goals });
      return;
    }
    if (path === '/courses') {
      await route.fulfill({ json: { items: [] } });
      return;
    }
    if (path === '/learning/progress') {
      await route.fulfill({
        json: {
          today: '2026-11-11',
          dailyMinutes: 30,
          goalsSet: false,
          todayMinutes: 30,
          streak: { current: 1, best: 1, activeToday: true },
          activity: [
            '2026-11-05',
            '2026-11-06',
            '2026-11-07',
            '2026-11-08',
            '2026-11-09',
            '2026-11-10',
            '2026-11-11',
          ].map((date, index) => ({
            date,
            minutes: index === 6 ? 30 : 0,
            activities: index === 6 ? 2 : 0,
            goalReached: index === 6,
          })),
          accuracy: { correct: 0, total: 0, percent: null },
          subjects: [],
          lastTest: null,
        },
      });
      return;
    }
    if (path === '/learning/history') {
      await route.fulfill({ json: { items: [], total: 0, nextOffset: null } });
      return;
    }
    if (path === '/practice/sets') {
      await route.fulfill({
        json: {
          sets: [
            {
              id: 'math-practice',
              subjectId: 'math',
              title: 'Тренировка: математика',
              group: 'main',
              minutes: 6,
              questionCount: 1,
              available: true,
              activeAttemptId:
                practiceAttempt?.status === 'active'
                  ? practiceAttempt.id
                  : null,
              lastResult: practiceAttempt?.result
                ? {
                    attemptId: practiceAttempt.id,
                    correct: practiceAttempt.result.correct,
                    total: practiceAttempt.result.total,
                    finishedAt: practiceAttempt.result.finishedAt,
                  }
                : null,
            },
          ],
        },
      });
      return;
    }
    if (
      path === '/practice/sets/math-practice/attempts' &&
      req.method() === 'POST'
    ) {
      practiceAttempt ??= {
        id: '9c030a38-bb76-4e2d-827a-a6d4b79789de',
        setId: 'math-practice',
        subjectId: 'math',
        title: 'Тренировка: математика',
        minutes: 6,
        number: 1,
        status: 'active',
        startedAt: now,
        finishedAt: null,
        questions: [
          {
            id: 'math-1',
            position: 1,
            topic: 'Числа',
            prompt: 'Сколько будет 2 + 2?',
            stem: 'Сколько будет 2 + 2?',
            columnA: null,
            columnB: null,
            options: [
              { id: 'А', text: '4' },
              { id: 'Б', text: '5' },
            ],
            review: null,
          },
        ],
        progress: { answered: 0, correct: 0, total: 1 },
        result: null,
      };
      await route.fulfill({ json: practiceAttempt });
      return;
    }
    if (path.startsWith('/practice/attempts/')) {
      if (!practiceAttempt || !path.includes(practiceAttempt.id)) {
        await route.fulfill({
          status: 404,
          json: { error: { code: 'not_found' } },
        });
        return;
      }
      if (path.endsWith('/answers') && req.method() === 'POST') {
        const body = req.postDataJSON() as {
          questionId: string;
          optionId: 'А' | 'Б';
        };
        if (body.questionId !== 'math-1') {
          await route.fulfill({
            status: 422,
            json: { error: { code: 'validation_error' } },
          });
          return;
        }
        const review = {
          selectedOptionId: body.optionId,
          correct: body.optionId === 'А',
          correctOptionId: 'А' as const,
          correctText: '4',
          explanation: 'Два плюс два равно четыре.',
          explanationKind: 'solution' as const,
          mistake: null,
          solution: '2 + 2 = 4',
        };
        const question = practiceAttempt.questions[0];
        if (!question) throw new Error('Missing practice question');
        practiceAttempt = {
          ...practiceAttempt,
          questions: [{ ...question, review }],
          progress: { answered: 1, correct: review.correct ? 1 : 0, total: 1 },
        };
        await route.fulfill({
          json: {
            questionId: 'math-1',
            review,
            progress: practiceAttempt.progress,
          },
        });
        return;
      }
      if (path.endsWith('/finish') && req.method() === 'POST') {
        if (practiceAttempt.progress.answered < 1) {
          await route.fulfill({
            status: 409,
            json: { error: { code: 'practice_incomplete' } },
          });
          return;
        }
        const review = practiceAttempt.questions[0]?.review;
        if (!review) throw new Error('Missing practice review');
        const result = {
          attemptId: practiceAttempt.id,
          setId: 'math-practice',
          correct: practiceAttempt.progress.correct,
          total: 1,
          completed: true as const,
          finishedAt: now,
          explanations: [
            {
              questionId: 'math-1',
              correct: review.correct,
              correctOptionId: review.correctOptionId,
              explanation: review.explanation,
            },
          ],
        };
        practiceAttempt = {
          ...practiceAttempt,
          status: 'finished',
          finishedAt: now,
          result,
        };
        await route.fulfill({ json: result });
        return;
      }
      await route.fulfill({ json: practiceAttempt });
      return;
    }
    if (path === '/mock-exam/attempts') {
      if (historyFail) {
        await route.fulfill({
          status: 503,
          json: { error: { code: 'SERVICE_BUSY' } },
        });
        return;
      }
      const cursor = url.searchParams.get('cursor');
      await route.fulfill({
        json: {
          items:
            emptyHistory || profile.name === 'Бек Второй'
              ? []
              : [
                  {
                    id: cursor ? secondId : firstId,
                    variant: cursor ? 'full' : 'short',
                    status: 'completed',
                    started_at: now,
                    completed_at: now,
                    score: {
                      points: cursor ? 140 : 125,
                      score_kind: 'training_estimate',
                    },
                  },
                ],
          next_cursor:
            emptyHistory || cursor || profile.name === 'Бек Второй'
              ? null
              : secondId,
          server_now: now,
        },
      });
      return;
    }
    if (path === '/bank/sections') {
      await route.fulfill(
        bankFail
          ? { status: 503, json: { error: { code: 'SERVICE_BUSY' } } }
          : { json: bankSections },
      );
      return;
    }
    if (path === '/bank/topics') {
      if (topicsFail) {
        await route.fulfill({
          status: 503,
          json: { error: { code: 'SERVICE_BUSY' } },
        });
        return;
      }
      if (url.searchParams.get('section') === 'physics') {
        await route.fulfill({
          json: [{ section: 'physics', topic: 'Механика', count: 80 }],
        });
        return;
      }
      if (url.searchParams.get('section') !== 'math_compare') {
        await route.fulfill({ json: [] });
        return;
      }
      await route.fulfill({
        json: [
          { section: 'math_compare', topic: 'Сравнение величин', count: 12 },
        ],
      });
      return;
    }
    throw new Error(`Unexpected account endpoint ${path}`);
  });
  await page.route('**/backend-api/**', (route) =>
    metadataUnavailable
      ? route.fulfill({
          status: 503,
          json: { error: { code: 'SERVICE_BUSY' } },
        })
      : route.fulfill({
          json: route.request().url().endsWith('/active')
            ? { attempt: null }
            : metadata,
        }),
  );
  const legacy: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/learning'))
      legacy.push(r.url());
  });
  return {
    patches,
    goalsWrites,
    setBankFail(value: boolean) {
      bankFail = value;
    },
    setTopicsFail(value: boolean) {
      topicsFail = value;
    },
    setBankSections(value: typeof bankSections) {
      bankSections = value;
    },
    requests,
    legacy,
    setFailPatch(value: boolean) {
      failPatch = value;
    },
    setHistoryFail(value: boolean) {
      historyFail = value;
    },
    setEmptyHistory() {
      emptyHistory = true;
    },
    setMetadataUnavailable(value: boolean) {
      metadataUnavailable = value;
    },
    setActiveAttempt(value: unknown) {
      activeAttempt = value;
    },
    expire() {
      signedIn = false;
    },
  };
}

test('account uses server identity and history, with a shared responsive layout', async ({
  page,
  isMobile,
}) => {
  const api = await backend(page);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Продолжим учиться, Алия' }),
  ).toBeVisible();
  await expect(
    page.getByText('125 баллов · тренировочная оценка'),
  ).toBeVisible();
  for (const path of [
    '/homework',
    '/practice',
    '/assignments',
    '/progress',
    '/probniki',
  ]) {
    await page.goto(path);
    await expect(
      page
        .locator(
          path === '/practice' ? '#platform-main h2' : '#platform-main h1',
        )
        .first(),
    ).toBeVisible();
    if (path === '/homework') {
      await expect(
        page.getByRole('heading', { name: 'Мой план', exact: true }),
      ).toBeVisible();
      expect(
        api.requests.some((request) => request.path === '/study-plan'),
      ).toBe(true);
    }
    await expect(
      page.locator('.platform-topbar__profile .ui-avatar'),
    ).toHaveAttribute('aria-label', 'Алия Тестовая');
    if (!isMobile) {
      const sidebar = await page.locator('.platform-sidebar').boundingBox();
      expect(sidebar?.width).toBe(257);
      const body = await page
        .locator('#platform-main > :first-child')
        .boundingBox();
      expect(body?.x).toBe(257);
      expect(
        await page
          .locator('#platform-main > :first-child')
          .evaluate((el) => getComputedStyle(el).paddingLeft),
      ).toBe('30px');
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  if (isMobile) {
    await page.getByRole('button', { name: 'Открыть меню' }).click();
    const menu = page.getByRole('dialog', { name: 'Меню платформы' });
    await menu.getByRole('link', { name: 'Мой прогресс', exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL('/progress');
  }
  expect(api.legacy).toEqual([]);
  expect(api.requests.every((r) => !r.guest)).toBe(true);
});

test('history paginates and bank search opens topics', async ({ page }) => {
  await backend(page);
  await page.goto('/progress');
  await expect(
    page.getByRole('heading', { name: 'Учебная сводка' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'История занятий' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Показать ещё' }).click();
  await expect(
    page.getByText('140 баллов · тренировочная оценка'),
  ).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Поиск по темам и заданиям' })
    .fill('Математика');
  await page
    .getByRole('link', { name: /Математика · сравнение величин/ })
    .click();
  await expect(
    page
      .locator('.courses-topics')
      .getByText('Сравнение величин', { exact: true }),
  ).toBeVisible();
});

test('goals save through the account API and practice restores an attempt', async ({
  page,
}) => {
  const api = await backend(page);
  await page.goto('/progress');
  await page.getByLabel('Желаемый балл основного ОРТ').fill('200');
  await page.getByLabel('Цель: Математика').fill('80');
  await page.getByLabel('Сколько минут в день готовы заниматься').fill('45');
  await page.getByRole('button', { name: 'Сохранить цели' }).click();
  await expect(page.getByText('Цели сохранены.')).toBeVisible();
  expect(api.goalsWrites).toContainEqual({
    revision: 0,
    mainTargetScore: 200,
    subjectTargets: { math: 80 },
    examDate: null,
    dailyMinutes: 45,
  });
  await page.goto('/practice');
  await page.getByRole('button', { name: 'Начать' }).click();
  await expect(page).toHaveURL(/\/practice\?attempt=/);
  await expect(
    page.getByRole('heading', { name: 'Сколько будет 2 + 2?' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Сколько будет 2 + 2?' }),
  ).toBeVisible();
  await expect(page.getByText('Верный ответ:', { exact: false })).toHaveCount(
    0,
  );
  await page.getByRole('radio', { name: 'Б. 5' }).check();
  await page.getByRole('button', { name: 'Проверить ответ' }).click();
  await expect(
    page.locator('.lesson-footer__message[role="status"]'),
  ).toContainText('Верный ответ: А.');
  await page.getByRole('button', { name: 'Почему?' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'Два плюс два равно четыре.',
  );
  await page.getByRole('button', { name: 'Понятно', exact: true }).click();
  await page.getByRole('button', { name: 'К повторению ошибок' }).click();
  await page
    .getByRole('button', { name: 'Повторить ошибки', exact: true })
    .click();
  await page.getByRole('radio', { name: 'А. 4' }).check();
  await page.getByRole('button', { name: 'Проверить ответ' }).click();
  await page.getByRole('button', { name: 'Завершить тренировку' }).click();
  await expect(
    page.getByRole('heading', { name: 'Тренировка завершена' }),
  ).toBeVisible();
  await expect(page.locator('.lesson-result__stats dd').last()).toContainText(
    'из 1',
  );
  await expect(
    page.locator('.lesson-result__stats dd').last().locator('.sr-only'),
  ).toHaveText('0');
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Тренировка завершена' }),
  ).toBeVisible();
});

test('history failure is not replaced by demo data; expired session closes platform', async ({
  page,
}) => {
  const api = await backend(page);
  api.setHistoryFail(true);
  await page.goto('/progress');
  await expect(
    page.getByRole('heading', { name: 'Не удалось загрузить пробники' }),
  ).toBeVisible();
  await expect(page.getByText('125 баллов · тренировочная оценка')).toHaveCount(
    0,
  );
  api.expire();
  await page.reload();
  await expect(page).toHaveURL(/\/login\?redirect=/);
  expect(api.legacy).toEqual([]);
});

test('home offers a trial when the plan is empty, expands section illustrations and fits a narrow screen', async ({
  page,
}) => {
  const api = await backend(page);
  api.setEmptyHistory();
  await page.goto('/');
  await expect(
    page.locator('.home-next').getByRole('link', { name: 'Выбрать пробник' }),
  ).toHaveAttribute('href', '/probniki');
  await expect(
    page.getByRole('heading', { name: 'Пробники ОРТ', exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('.home-direction')).toHaveCount(3);
  await page.getByRole('button', { name: 'Все направления' }).click();
  await expect(page.locator('.home-direction')).toHaveCount(5);
  await expect(
    page.getByRole('link', { name: 'Посмотреть темы', exact: true }),
  ).toHaveAttribute('href', '/assignments?section=math_compare');
  await expect(
    page.getByText('Ваш следующий шаг к уверенному ОРТ'),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Ваш следующий шаг', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Серия занятий', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.account-streak__week li')).toHaveCount(7);
  await expect(page.locator('.account-streak')).toContainText('1 дн. подряд');
  await page.getByLabel('О серии занятий', { exact: true }).click();
  await expect(
    page.getByText('Серия показывает, сколько дней подряд вы занимались.'),
  ).toBeVisible();
  await page.getByLabel('О серии занятий', { exact: true }).click();
  await expect(page.getByText('Первый пробник ещё впереди')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    await page
      .locator('.account-home img')
      .evaluateAll((images) =>
        images.every(
          (img) =>
            img instanceof HTMLImageElement &&
            img.complete &&
            img.naturalWidth > 0,
        ),
      ),
  ).toBe(true);
  expect(api.legacy).toEqual([]);
});

test('home resumes only the active account attempt without guest fallback or creating an attempt', async ({
  page,
}) => {
  const api = await backend(page);
  api.setActiveAttempt({
    id: firstId,
    variant: 'full',
    status: 'in_progress',
    revision: 1,
    server_now: now,
    current_section_id: 'math_compare',
    sections: [
      {
        id: 'math_compare',
        status: 'in_progress',
        deadline_at: null,
        answered_count: 6,
        can_complete_early: false,
      },
    ],
    answers: {},
  });
  await page.goto('/');
  await expect(
    page.getByRole('progressbar', { name: 'Доля вопросов с ответами' }),
  ).toHaveAttribute('value', '4');
  await expect(
    page.getByRole('link', { name: 'Продолжить пробник', exact: true }),
  ).toHaveAttribute('href', `/ort/exam/${firstId}`);
  await expect(
    page.locator('.home-next').getByRole('link', { name: 'Выбрать пробник' }),
  ).toHaveCount(0);
  expect(
    api.requests.some(
      (request) => request.path === '/mock-exam/attempts/active',
    ),
  ).toBe(true);
  expect(api.requests.every((request) => !request.guest)).toBe(true);
});

test('home metadata error keeps a catalogue link without invented exam counts', async ({
  page,
}) => {
  const api = await backend(page);
  api.setMetadataUnavailable(true);
  await page.goto('/');
  const nextAction = page.locator('.home-next');
  await expect(
    nextAction.getByRole('link', { name: 'Выбрать пробник', exact: true }),
  ).toHaveAttribute('href', '/probniki');
  await expect(nextAction.locator('.home-exam-facts')).toHaveCount(0);
  api.setMetadataUnavailable(false);
  await page.reload();
  await expect(
    nextAction.getByRole('link', {
      name: 'Выбрать пробник',
      exact: true,
    }),
  ).toBeVisible();
});

test('course catalogue filters, sorts and opens server topics with back navigation', async ({
  page,
}) => {
  await backend(page);
  await page.goto('/assignments');
  await expect(
    page.getByRole('heading', { name: 'Курсы', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.courses-card')).toHaveCount(5);
  await page
    .getByRole('group', { name: 'Направления подготовки' })
    .getByRole('button', { name: 'Математика', exact: true })
    .click();
  await expect(page.locator('.courses-card')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Сортировка направлений' }).click();
  await page.getByRole('option', { name: 'Больше заданий' }).click();
  await expect(page.locator('.courses-card h2').first()).toHaveText(
    'Сравнение величин',
  );
  await expect(
    page.getByRole('button', { name: 'Фильтры', exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('.courses-footnote')).toHaveCount(0);
  await page
    .getByRole('link', { name: 'Открыть направление: Сравнение величин' })
    .click();
  await expect(page).toHaveURL(/section=math_compare/);
  await expect(
    page.getByRole('heading', { name: 'Темы раздела' }),
  ).toBeVisible();
  await expect(page.locator('.courses-topics li')).toContainText(
    'Сравнение величин',
  );
  await expect(page.locator('.courses-topics li')).toContainText('12 заданий');
  await page.goBack();
  await expect(page.locator('.courses-card')).toHaveCount(2);
  await page
    .getByRole('group', { name: 'Направления подготовки' })
    .getByRole('button', { name: 'Русский язык', exact: true })
    .click();
  await expect(page.locator('.courses-card')).toHaveCount(2);
  await page
    .getByRole('group', { name: 'Направления подготовки' })
    .getByRole('button', { name: 'Все', exact: true })
    .click();
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(page.locator('.courses-card')).toHaveCount(5);
});

test('empty bank keeps editorial directions honest and topic errors can recover', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const api = await backend(page);
  api.setBankSections([]);
  await page.goto('/assignments');
  await expect(page.locator('.courses-card')).toHaveCount(5);
  await expect(
    page.locator('.courses-card').getByText('Темы готовятся', { exact: true }),
  ).toHaveCount(5);
  await page
    .getByRole('link', { name: 'Открыть направление: Практическая грамматика' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Темы пока не опубликованы' }),
  ).toBeVisible();
  api.setTopicsFail(true);
  await page.goto('/assignments?section=math_compare');
  await expect(
    page.locator('.courses-topics').getByRole('alert'),
  ).toBeVisible();
  api.setTopicsFail(false);
  await page
    .locator('.courses-topics')
    .getByRole('button', { name: 'Повторить' })
    .click();
  await expect(page.locator('.courses-topics li')).toContainText('12 заданий');
  await page.goto('/assignments?section=missing');
  await expect(
    page.getByRole('heading', { name: 'Раздел не найден' }),
  ).toBeVisible();
  expect(api.legacy).toEqual([]);
});

test('catalogue API failure never becomes zero and unknown published sections remain visible', async ({
  page,
}) => {
  const api = await backend(page);
  api.setBankFail(true);
  await page.goto('/assignments');
  await expect(
    page.getByRole('heading', { name: 'Не удалось проверить доступность тем' }),
  ).toBeVisible({ timeout: 10_000 });
  await expect(
    page.locator('.courses-card').getByText('Темы готовятся'),
  ).toHaveCount(0);
  await expect(
    page.locator('.courses-card').getByText('Статус тем недоступен'),
  ).toHaveCount(5);
  api.setBankFail(false);
  api.setBankSections([
    { section: 'math_compare', subject: 'math', count: 12 },
    { section: 'math_subject', subject: 'math', count: 1319 },
    { section: 'physics', subject: 'physics', count: 3258 },
    { section: 'chemistry', subject: 'chemistry', count: 1624 },
    { section: 'biology', subject: 'biology', count: 762 },
    { section: 'new_section', subject: 'new', count: 5 },
  ]);
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.locator('.courses-card')).toHaveCount(10);
  await page
    .getByRole('group', { name: 'Направления подготовки' })
    .getByRole('button', { name: 'Естественные науки' })
    .click();
  await expect(page.locator('.courses-card')).toHaveCount(3);
  await expect(page.locator('.courses-card')).toContainText([
    'Физика',
    'Химия',
    'Биология',
  ]);
  await page.getByRole('link', { name: 'Открыть направление: Физика' }).click();
  await expect(page.locator('.courses-topics li')).toContainText('Механика');
  await expect(
    page.getByRole('link', { name: 'Перейти к пробникам' }),
  ).toHaveCount(0);
  await page.goBack();
  await page
    .getByRole('group', { name: 'Направления подготовки' })
    .getByRole('button', { name: 'Математика' })
    .click();
  await expect(page.locator('.courses-card')).toHaveCount(3);
  await expect(
    page.getByRole('link', {
      name: 'Открыть направление: Предметная математика',
    }),
  ).toBeVisible();
  await page
    .getByRole('group', { name: 'Направления подготовки' })
    .getByRole('button', { name: 'Другие', exact: true })
    .click();
  await expect(page.locator('.courses-card')).toHaveCount(1);
  await expect(page.locator('.courses-card')).toContainText('5 заданий');
});

test('course detail expands its overview, shares the canonical link and keeps learning progress unknown', async ({
  page,
  context,
}) => {
  await backend(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/assignments?section=math_compare');
  await expect(
    page.getByRole('heading', {
      name: 'Сравнение величин',
      level: 1,
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.course-detail__meta')).toContainText('1 тема');
  await expect(page.locator('.course-detail__meta')).toContainText(
    '12 заданий',
  );
  const more = page.getByRole('button', { name: 'Читать дальше', exact: true });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#course-about-more')).toBeHidden();
  await more.click();
  await expect(page.locator('#course-about-more')).toBeVisible();
  await page.getByRole('button', { name: 'Свернуть', exact: true }).click();
  await expect(page.locator('#course-about-more')).toBeHidden();
  await page
    .getByRole('button', { name: 'Скопировать ссылку на курс' })
    .click();
  await expect(
    page.getByText('Ссылка скопирована', { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL('/assignments?section=math_compare', page.url()).href,
  );
  await expect(page.locator('.course-detail__learning-status')).toContainText(
    'Пока недоступен',
  );
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(
    page
      .locator('.course-detail__rail')
      .getByRole('link', { name: 'Перейти к пробникам' }),
  ).toHaveAttribute('href', '/probniki');
  await expect(
    page.getByRole('link', { name: 'Открыть мой прогресс' }),
  ).toHaveAttribute('href', '/progress');
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('course link copy failure never claims success', async ({ page }) => {
  await backend(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('denied')) },
    });
  });
  await page.goto('/assignments?section=math_choice');
  await page
    .getByRole('button', { name: 'Скопировать ссылку на курс' })
    .click();
  await expect(
    page.getByText(
      'Не удалось скопировать ссылку. Скопируйте адрес из строки браузера.',
    ),
  ).toBeVisible();
  await expect(
    page.getByText('Ссылка скопирована', { exact: true }),
  ).toHaveCount(0);
});

test('practice keeps feedback on the answered question and supports retry, exit and resume', async ({
  page,
}, testInfo) => {
  await backend(page);
  const id = '9c030a38-bb76-4e2d-827a-a6d4b79789de';
  let answers = 0;
  let state: PracticeAttempt = {
    id,
    setId: 'math-practice',
    subjectId: 'math',
    title: 'Тренировка: математика',
    minutes: 6,
    number: 1,
    status: 'active',
    startedAt: now,
    finishedAt: null,
    result: null,
    progress: { answered: 0, correct: 0, total: 2 },
    questions: [1, 2].map((n) => ({
      id: `q${String(n)}`,
      position: n,
      topic: 'Числа',
      prompt: `Вопрос ${String(n)}`,
      stem: `Вопрос ${String(n)}`,
      columnA: null,
      columnB: null,
      options: [
        { id: 'А', text: 'Первый ответ' },
        { id: 'Б', text: 'Второй ответ' },
      ],
      review: null,
    })),
  };
  await page.route('**/auth-api/practice/attempts/**', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: state });
      return;
    }
    answers++;
    if (answers === 1) {
      await route.fulfill({
        status: 503,
        json: { error: { code: 'SERVICE_BUSY' } },
      });
      return;
    }
    const review = {
      selectedOptionId: 'А' as const,
      correct: true,
      correctOptionId: 'А' as const,
      correctText: 'Первый ответ',
      explanation: String.raw`**Объяснение первого ответа**

Доля равна $\frac{1}{2}$.

1. Умножим обе части на $2$.
2. Получим результат.`,
      explanationKind: 'solution' as const,
      mistake: null,
      solution: String.raw`$$\frac{1}{2} + \frac{1}{2} = 1$$`,
    };
    state = {
      ...state,
      progress: { answered: 1, correct: 1, total: 2 },
      questions: state.questions.map((q, i) => (i ? q : { ...q, review })),
    };
    await route.fulfill({
      json: { questionId: 'q1', review, progress: state.progress },
    });
  });
  await page.goto(`/practice?attempt=${id}`);
  await expect(
    page.getByRole('heading', { name: 'Вопрос 1', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.getByRole('button', { name: 'Выключить звук' }).click();
  await page.getByRole('radio', { name: 'А. Первый ответ' }).check();
  await page.getByRole('button', { name: 'Проверить ответ' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(
    page.getByRole('radio', { name: 'А. Первый ответ' }),
  ).toBeChecked();
  await page.getByRole('button', { name: 'Проверить ответ' }).click();
  await expect(page.getByText('Верно!', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 1', exact: true }),
  ).toBeVisible();
  expect(answers).toBe(2);
  await page.screenshot({
    path: testInfo.outputPath('practice-feedback.png'),
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Почему?' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'Объяснение первого ответа',
  );
  await page.getByRole('button', { name: 'Показать всё' }).click();
  await expect(page.getByRole('dialog').locator('ol li')).toHaveCount(2);
  await expect(
    page.getByRole('dialog').locator('.katex-display'),
  ).toBeVisible();
  await expect(
    page.getByRole('dialog').locator('mfrac').first(),
  ).toBeAttached();
  await expect(page.getByRole('dialog').locator('.math-error')).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath('practice-explanation.png'),
    animations: 'disabled',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Понятно', exact: true }).click();
  await page.getByRole('button', { name: 'Следующий вопрос' }).click();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 2', exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole('button', { name: 'Проверить ответ' }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Выйти из тренировки' }).click();
  await page.getByRole('button', { name: 'Продолжить тренировку' }).click();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Вопрос 2', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Включить звук' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('practice-question.png'),
    fullPage: true,
  });
});

test('practice catalogue has illustrated cards and fits narrow screens', async ({
  page,
}, testInfo) => {
  await backend(page);
  await page.route('**/auth-api/study-plan', (route) =>
    route.fulfill({
      json: {
        revision: 1,
        today: '2026-11-11',
        units: [],
        tasks: ['theory', 'exercise', 'quiz'].map((kind, index) => ({
          id: `daily-${String(index)}`,
          title: 'Задание дня',
          unitId: 'math',
          subject: 'math',
          kind,
          minutes: 5,
          due: '2026-11-11',
          status: index < 2 ? 'mastered' : 'new',
          body: '',
          questions: [],
        })),
      },
    }),
  );
  const subjects = [
    ['math', 'Математика'],
    ['analogy', 'Аналогии'],
    ['reading', 'Понимание текста'],
    ['grammar', 'Грамматика'],
    ['physics', 'Физика'],
    ['chemistry', 'Химия'],
    ['biology', 'Биология'],
  ];
  await page.route('**/auth-api/practice/sets', (route) =>
    route.fulfill({
      json: {
        sets: subjects.map(([id, title], i) => ({
          id: `${id ?? ''}-practice`,
          subjectId: id,
          title: `Тренировка: ${title ?? ''}`,
          group: i < 4 ? 'main' : 'subject',
          minutes: 6,
          questionCount: i === 2 ? 0 : 6,
          available: i !== 2,
          activeAttemptId: null,
          lastResult: null,
        })),
      },
    }),
  );
  await page.goto('/practice');
  await expect(page.locator('.account-practice__art')).toHaveCount(7);
  await expect(
    page.getByRole('heading', { name: 'Математика', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Задания дня' }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: 'Завершите задания на сегодня' }),
  ).toHaveAttribute('aria-valuenow', '2');
  await expect(
    page.getByRole('progressbar', { name: 'Закрепите темы на практике' }),
  ).toHaveAttribute('aria-valuenow', '1');
  await expect(
    page.getByRole('link', { name: 'Все', exact: true }),
  ).toHaveAttribute('href', '/homework?view=list&mission=daily');
  await page.locator('.account-practice__set').last().scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page
        .locator('.account-practice__art')
        .evaluateAll((images) =>
          images.every(
            (img) =>
              img instanceof HTMLImageElement &&
              img.complete &&
              img.naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: testInfo.outputPath('practice-catalogue.png'),
    animations: 'disabled',
    fullPage: true,
  });
  await expect(
    page
      .locator('.account-practice__set')
      .filter({ hasText: 'Понимание текста' })
      .getByRole('button'),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.account-practice__art').first()).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page
    .locator('.account-practice__set')
    .filter({ hasText: 'Математика' })
    .getByRole('button', { name: 'Начать' })
    .click();
  await expect(page).toHaveURL(/practice\?attempt=/);
});

test('practice geometry steps restore labels, zoom and move a constrained graph point', async ({
  page,
  isMobile,
}, testInfo) => {
  await backend(page);
  const id = '7529b6b2-a3f8-414b-8e56-39d020324cb7';
  let state: PracticeAttempt = {
    id,
    setId: 'geometry-demo',
    subjectId: 'math',
    title: 'Геометрия и графики',
    minutes: 6,
    number: 1,
    status: 'active',
    startedAt: now,
    finishedAt: null,
    result: null,
    progress: { answered: 0, correct: 0, total: 3 },
    questions: structuredClone(geometryDemoQuestions),
  };
  await page.route('**/auth-api/practice/attempts/**', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: state });
      return;
    }
    const input = route.request().postDataJSON() as {
      questionId: string;
      optionId: 'А';
    };
    const question = state.questions.find((q) => q.id === input.questionId);
    if (!question) throw new Error('Missing demo question');
    const review = geometryDemoReview(question, input.optionId);
    state = {
      ...state,
      questions: state.questions.map((q) =>
        q.id === question.id ? { ...q, review } : q,
      ),
      progress: {
        ...state.progress,
        answered: state.progress.answered + 1,
        correct: state.progress.correct + 1,
      },
    };
    await route.fulfill({
      json: { questionId: question.id, review, progress: state.progress },
    });
  });
  await page.setViewportSize({ width: isMobile ? 360 : 1280, height: 900 });
  await page.goto(`/practice?attempt=${id}`);
  await expect(page.locator('.geometry-svg')).toBeVisible();
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Проверить ответ' }).click();
  await page.getByRole('button', { name: 'Почему?' }).click();
  const dialog = page.getByRole('dialog', { name: 'Разберём ответ' });
  await expect(dialog.getByText('Шаг 1 из 4')).toBeVisible();
  await expect(dialog.locator('[data-figure-id="angleC"]')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('[data-figure-id="angleB"]')).toHaveAttribute(
    'data-highlighted',
    'true',
  );
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(
    dialog.locator('[data-figure-id="angleC"] annotation'),
  ).toHaveText('40^\\circ');
  await dialog.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(dialog.locator('[data-figure-id="angleC"]')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'угол B', exact: true }).click();
  await expect(dialog.locator('[data-figure-id="angleB"]')).toHaveAttribute(
    'data-highlighted',
    'true',
  );
  await expect(
    dialog.locator('[data-figure-id="seg-CA"] path'),
  ).toHaveAttribute('stroke-dasharray', '1 1');
  await expect(
    dialog.locator('[data-figure-id="angleB"] path'),
  ).toHaveAttribute('stroke-dasharray', '1 1');
  await page.screenshot({
    path: testInfo.outputPath('geometry-steps.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await dialog
    .getByRole('button', { name: 'Открыть чертёж на весь экран' })
    .click();
  const viewer = page.getByRole('dialog', { name: 'Чертёж', exact: true });
  await viewer.getByRole('button', { name: 'Увеличить чертёж' }).click();
  await expect(viewer.getByLabel('Масштаб', { exact: true })).toHaveText(
    '125%',
  );
  await viewer.getByRole('button', { name: 'Закрыть чертёж' }).click();
  await expect(
    dialog.getByRole('button', { name: 'Открыть чертёж на весь экран' }),
  ).toBeFocused();
  await dialog.getByRole('button', { name: 'Показать всё' }).click();
  await expect(dialog.locator('.step-explanation__text')).toHaveCount(4);
  await page.getByRole('button', { name: 'Понятно', exact: true }).click();
  await page.getByRole('button', { name: 'Следующий вопрос' }).click();
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Проверить ответ' }).click();
  await page.getByRole('button', { name: 'Почему?' }).click();
  await expect(dialog.locator('[data-figure-id="seg-OA"]')).toBeAttached();
  await expect(dialog.locator('[data-figure-id="seg-OA"] path')).toHaveCSS(
    'opacity',
    '1',
  );
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('[data-figure-id="arc-AB"]')).toHaveAttribute(
    'data-highlighted',
    'true',
  );
  await page.getByRole('button', { name: 'Понятно', exact: true }).click();
  await page.getByRole('button', { name: 'Следующий вопрос' }).click();
  await expect(page.locator('.MafsView')).toBeVisible();
  const point = page.locator('.mafs-movable-point');
  await point.focus();
  const output = page.getByLabel('Координаты P');
  const initial = await output.textContent();
  await page.keyboard.press('ArrowRight');
  await expect(output).not.toHaveText(initial ?? '');
  const beforeDrag = await output.textContent();
  const dot = page.locator('.mafs-movable-point-point');
  const bounds = await dot.boundingBox();
  if (!bounds) throw new Error('Missing movable point');
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2;
  if (isMobile) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 25, y: y - 10 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await cdp.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 35, y - 10, { steps: 5 });
    await page.mouse.up();
  }
  await expect(output).not.toHaveText(initial ?? '');
  await expect(output).not.toHaveText(beforeDrag ?? '');
  const coordinates = /\((-?[\d.]+); (-?[\d.]+)\)/.exec(
    await output.innerText(),
  );
  expect(coordinates).not.toBeNull();
  expect(Number(coordinates?.[2])).toBeCloseTo(
    Number(coordinates?.[1]) ** 2,
    1,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('interactive-graph.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/practice?attempt=${id}`);
  // A fresh attempt containing the triangle verifies reduced motion without changing the server protocol.
  state = {
    ...state,
    questions: structuredClone(geometryDemoQuestions),
    progress: { answered: 0, correct: 0, total: 3 },
  };
  await page.reload();
  await expect(page.locator('.geometry-svg')).toHaveAttribute(
    'data-reduced-motion',
    'true',
  );
  await expect(page.locator('.geometry-svg path').first()).not.toHaveAttribute(
    'stroke-dashoffset',
    '1px',
  );
});

test('practice numbers use interface type and long formulas scroll inside 360px', async ({
  page,
}) => {
  await backend(page);
  const id = 'e447ed92-aee3-4de7-956d-54e1433f0350';
  const question = {
    id: 'typography',
    position: 1,
    topic: 'Числа',
    stem:
      'Числа 1, 916, 15, 7. $$' +
      Array.from({ length: 24 }, (_, i) => `x_{${String(i)}}`).join('+') +
      '$$',
    prompt: '',
    columnA: null,
    columnB: null,
    options: [
      { id: 'А', text: '130' },
      { id: 'Б', text: '61' },
      { id: 'В', text: '8' },
    ],
    review: null,
  };
  await page.route('**/auth-api/practice/attempts/**', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        json: {
          id,
          setId: 'math-practice',
          subjectId: 'math',
          title: 'Числа',
          minutes: 1,
          number: 1,
          status: 'active',
          startedAt: now,
          finishedAt: null,
          result: null,
          questions: [question],
          progress: { answered: 0, correct: 0, total: 1 },
        },
      });
      return;
    }
    await route.fulfill({
      json: {
        questionId: question.id,
        review: {
          selectedOptionId: 'Б',
          correct: false,
          correctOptionId: 'А',
          correctText: '130',
          explanation: 'Правильное число — 130.',
          explanationKind: 'solution',
          mistake: null,
          solution: '',
        },
        progress: { answered: 1, correct: 0, total: 1 },
      },
    });
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/practice?attempt=${id}`);
  const numbers = page.locator('.lesson-option__text .num');
  await expect(numbers).toHaveText(['130', '61', '8']);
  await expect(page.locator('.lesson-option__text .katex')).toHaveCount(0);
  expect(
    await numbers
      .first()
      .evaluate(
        (node) =>
          getComputedStyle(node).fontFamily ===
          getComputedStyle(node.parentElement ?? node).fontFamily,
      ),
  ).toBe(true);
  const formula = page.locator('.question-text .math-block');
  await expect(formula.locator('math')).toBeAttached();
  expect(
    await formula.evaluate((node) => node.scrollWidth > node.clientWidth),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('radio', { name: 'Б. 61', exact: true }).check();
  await page.getByRole('button', { name: 'Проверить ответ' }).click();
  await expect(page.locator('.lesson-footer .num').last()).toHaveText('130');
  await expect(page.locator('.lesson-footer .katex')).toHaveCount(0);
});
