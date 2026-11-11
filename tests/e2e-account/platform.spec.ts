import { expect, test, type Page } from '@playwright/test';
import metadata from '../../src/app/mocks/diagnostic-metadata.json' with { type: 'json' };
import type { PracticeAttempt } from '../../src/entities/practice';
const firstId = '5c030a38-bb76-4e2d-827a-a6d4b79789de';
const secondId = '6c030a38-bb76-4e2d-827a-a6d4b79789de';
const now = '2026-11-10T12:00:00Z';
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
  const requests: { path: string; guest: string | undefined }[] = [];
  await page.route('**/auth-api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace('/auth-api', '');
    requests.push({ path, guest: req.headers()['x-guest-id'] });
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
    await expect(page.locator('#platform-main h1')).toBeVisible();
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
  await expect(page.getByText('Верный ответ: А. 4')).toBeVisible();
  await page.getByRole('button', { name: 'Завершить тренировку' }).click();
  await expect(
    page.getByRole('heading', { name: 'Тренировка завершена' }),
  ).toBeVisible();
  await expect(page.getByText('0 из 1')).toBeVisible();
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

test('home starts with a real trial, expands section illustrations and fits a narrow screen', async ({
  page,
}) => {
  const api = await backend(page);
  api.setEmptyHistory();
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'Начать короткий пробник' }),
  ).toHaveAttribute('href', '/ort?variant=short');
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
  await expect(
    page.getByText('Учёт серии пока недоступен', { exact: true }),
  ).toBeVisible();
  await page.getByLabel('О серии занятий', { exact: true }).click();
  await expect(
    page.getByText('Учёт серии пока недоступен. Когда он появится', {
      exact: false,
    }),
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
    page.getByRole('link', { name: 'Начать короткий пробник' }),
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
      name: 'Начать короткий пробник',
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
  ).toBeVisible();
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

for (const entry of ['Начать урок', 'Читать теорию']) {
  test(`course entry dialog opens ${entry}, closes accessibly and enters the selected lesson mode`, async ({
    page,
  }, testInfo) => {
    await backend(page);
    await page.goto('/assignments?section=math_choice');
    await expect(
      page.locator('.course-detail__hero').getByText('Начать обучение'),
    ).toBeVisible();
    const trigger = page.locator('.course-detail__hero').getByRole('button', {
      name: 'Начать обучение',
      exact: true,
    });
    if (entry === 'Начать урок')
      await page.screenshot({
        path: `.impeccable/review/lesson-motion-${testInfo.project.name}-hero.png`,
      });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Доли и проценты' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('5 заданий');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await page
      .getByRole('button', { name: 'Доли и проценты', exact: false })
      .click();
    await expect(dialog).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (entry === 'Начать урок') {
      await page.screenshot({
        path: `.impeccable/review/course-start-${testInfo.project.name}.png`,
      });
      await page.setViewportSize({ width: 320, height: 568 });
      const box = await dialog.boundingBox();
      if (!box) throw new Error('Course entry dialog is not visible');
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }
    await dialog.getByRole('link', { name: entry, exact: true }).click();
    await expect(
      page.getByRole('heading', {
        name:
          entry === 'Начать урок'
            ? 'Какая часть фигуры закрашена?'
            : 'Целое можно разделить',
      }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}
