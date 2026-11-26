import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../fixtures/platform-test';
import {
  installLearnReads,
  learnFixtureQuestion,
  learningReads,
  testLearnSession,
  testSessionId,
} from '../fixtures/learning-path';
import type { LearnSessionKind } from '@/entities/learning-path';

const root = '/auth-api/learn';
const sectionPath = '**/auth-api/learn/sections/math-s1/test';
const q = (id: string, stem: string) => learnFixtureQuestion(id, stem);
const sessionUrl = `/learn/${testSessionId}`;
const pathRoute = '**/auth-api/learn/subjects/math/path';

async function noViolations(page: Page, selector: string) {
  const axe = await new AxeBuilder({ page }).include(selector).analyze();
  expect(axe.violations).toEqual([]);
}

async function answer(page: Page, correct = true, advance = true) {
  await page
    .getByRole('radio', { name: correct ? /Чётное/ : /Нечётное/ })
    .check();
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  if (advance)
    await page
      .getByRole('button', {
        name: /^(Следующий вопрос|Завершить занятие|Продолжить)$/,
      })
      .click();
}

test('current unit opens by keyboard and scenes respect reduced motion', async ({
  page,
  isMobile,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/path?subject=math');
  const unit = page.getByRole('button', { name: /Юнит 1. Свойства чисел/ });
  const scene = page.locator('[data-learn-node="math-u01"] .pi_u01');
  await expect(scene).toBeVisible();
  await expect(scene.locator('.eye').first()).toHaveCSS(
    'animation-name',
    'none',
  );
  await expect(page.locator('.learn-unit-banner')).toContainText(
    'Свойства чисел',
  );
  await unit.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Свойства чисел' });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Продолжить' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(unit).toBeFocused();
  await expect(
    page.getByRole('combobox', { name: 'Предмет', exact: true }),
  ).toBeVisible();
  if (isMobile) {
    const rail = page.getByRole('complementary', { name: 'План и прогноз' });
    await expect(
      rail.getByRole('heading', { name: 'Прогноз балла' }),
    ).toBeVisible();
  }
  await noViolations(page, '.learn-path-page');
  await page.screenshot({
    path: info.outputPath('path.png'),
    animations: 'disabled',
  });
});

async function mockUnitFlow(page: Page, firstTestPasses = true) {
  let step:
    'entry' | 'theory' | 'practice' | 'mini_test' | 'fixing' | 'closed' =
    'entry';
  let tests = 0;
  let snapshot: ReturnType<typeof testLearnSession> | undefined;
  let incorrect: string[] = [];
  const initial = learningReads();
  function initialSession(kind: LearnSessionKind) {
    return testLearnSession({
      id: crypto.randomUUID(),
      kind,
      questions: [
        q(
          `${kind}-1`,
          kind === 'practice' ? 'Число 14 чётное?' : 'Число 8 чётное?',
        ),
      ],
    });
  }
  await page.route('**/auth-api/learn/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    const reads = learningReads(undefined, undefined, {
      mathState:
        step === 'entry'
          ? 'available'
          : step === 'theory' || step === 'practice'
            ? 'learning'
            : step,
      step,
    });
    if (pathname === root + '/units/math-u01/theory') {
      await route.fulfill({
        json: {
          unitSlug: 'math-u01',
          blocks: [],
          examples: [
            {
              question: q('ex', 'Число 6 чётное?'),
              correctAnswer: 'А',
              solution: '6 делится на 2.',
            },
          ],
          passages: [],
        },
      });
      return;
    }
    if (pathname === root + '/units/math-u01/theory/complete') {
      step = 'practice';
      await route.fulfill({ json: initial['/learn/units/math-u01'] });
      return;
    }
    if (pathname === root + '/units/math-u01/next') {
      if (step === 'theory' || step === 'closed')
        throw new Error('Unexpected unit start');
      snapshot = initialSession(step);
      incorrect = [];
      await route.fulfill({ json: snapshot });
      return;
    }
    if (snapshot && pathname.startsWith(root + '/sessions/' + snapshot.id)) {
      if (pathname.endsWith('/answers')) {
        const body = route.request().postDataJSON() as {
          itemId: string;
          answer: string;
          sequence: number;
        };
        expect(body.sequence).toBe(snapshot.sequence + 1);
        const correct = body.answer === 'А';
        const similar =
          !correct && snapshot.kind === 'practice'
            ? q('similar', 'Число 26 чётное?')
            : null;
        const immediate =
          snapshot.kind === 'practice' || snapshot.kind === 'fixing';
        const grade = {
          itemId: body.itemId,
          isCorrect: correct,
          correctAnswer: 'А',
          explanation: 'Число делится на 2.',
          solution: 'Проверяем остаток.',
          mistake: correct ? null : 'parity',
        };
        if (!correct) incorrect.push(body.itemId);
        snapshot.sequence = body.sequence;
        snapshot.answeredItemIds.push(body.itemId);
        if (similar) snapshot.questions.push(similar);
        await route.fulfill({
          json: {
            itemId: body.itemId,
            sequence: body.sequence,
            isCorrect: immediate ? correct : null,
            feedback: immediate ? grade : null,
            similar,
            passages: [],
            nextQuestions: [],
          },
        });
      } else if (pathname.endsWith('/finish')) {
        const kind = snapshot.kind;
        const passed = kind !== 'mini_test' || firstTestPasses || ++tests > 1;
        if (kind === 'entry') step = 'theory';
        if (kind === 'practice' || kind === 'fixing') step = 'mini_test';
        if (kind === 'mini_test') step = passed ? 'closed' : 'fixing';
        await route.fulfill({
          json: {
            id: snapshot.id,
            kind,
            passed,
            total: 1,
            correct: incorrect.length > 0 ? 0 : 1,
            unitState: step === 'theory' ? 'learning' : step,
            unitClosed: step === 'closed',
            unlockedUnits: step === 'closed' ? ['math-u02'] : [],
            xp: step === 'closed' ? 30 : 5,
            streakCurrent: 6,
            reviews: incorrect.map((itemId) => ({
              itemId,
              isCorrect: false,
              correctAnswer: 'А',
              explanation: 'Проверь делимость на 2.',
              solution: 'Проверяем остаток.',
              mistake: 'parity',
            })),
          },
        });
      } else {
        await route.fulfill({ json: snapshot });
      }
      return;
    }
    const key = pathname.slice('/auth-api'.length);
    if (method === 'GET' && Object.hasOwn(reads, key))
      await route.fulfill({ json: reads[key] });
    else await route.fallback();
  });
}

test('a new student can start from the map before taking the diagnostic', async ({
  page,
}) => {
  await mockUnitFlow(page);
  await page.route(`**${root}/diagnostic/result`, (route) =>
    route.fulfill({
      status: 404,
      json: { error: { code: 'learn_diagnostic_not_found' } },
    }),
  );
  await page.goto('/path?subject=math');
  const banner = page.locator('.learn-unit-banner');
  await expect(banner).toContainText('Свойства чисел');
  await expect(
    page.getByRole('heading', { name: 'Мой путь', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Предмет' })).toBeInViewport({
    ratio: 1,
  });
  await page.getByText('Диагностика · 15 минут', { exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'Начать диагностику' }),
  ).toBeVisible();
  await banner.getByRole('button', { name: /начать/i }).click();
  await expect(
    page.getByRole('heading', { name: 'Вход', exact: true }),
  ).toBeVisible();
});

test('a link to a later unit opens the requested topic and restores focus', async ({
  page,
}) => {
  await page.goto('/path?subject=math&unit=math-u05');
  const details = page.getByRole('dialog', { name: 'Линейные уравнения' });
  await expect(details).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();
  await expect(
    page.getByRole('button', { name: /Юнит 5. Линейные уравнения/ }),
  ).toBeFocused();
});

async function enterPractice(page: Page) {
  await page.goto('/path?subject=math&unit=math-u01');
  await page
    .getByRole('dialog', { name: 'Свойства чисел' })
    .getByRole('button', { name: 'Начать', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Вход', exact: true }),
  ).toBeVisible();
  await answer(page);
  await page.getByRole('button', { name: 'К теории' }).click();
  await expect(page.getByText('Разобранный пример')).toBeVisible();
  const choices = page.getByRole('group', {
    name: 'Варианты ответа к примеру',
  });
  await choices.getByRole('radio', { name: /Нечётное/ }).check();
  await expect(choices.getByRole('radio', { name: /Нечётное/ })).toBeChecked();
  await page.getByText('Показать решение').click();
  await expect(
    page.getByRole('dialog').getByText('6 делится на 2.'),
  ).toBeVisible();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Понятно', exact: true })
    .click();
  await page.getByRole('button', { name: 'Понятно, дальше' }).click();
  await expect(
    page.getByRole('heading', { name: 'Практика', exact: true }),
  ).toBeVisible();
}

test('unit goes from entry through theory and practice to a confirmed unlock', async ({
  page,
}, info) => {
  await mockUnitFlow(page);
  await enterPractice(page);
  await noViolations(page, '.lesson-workspace');
  await answer(page, false, false);
  await expect(page.getByText('Сейчас будет похожая задача.')).toBeVisible();
  await expect(page.getByText('Не совсем', { exact: true })).toBeVisible();
  await page
    .getByRole('button', {
      name: /^(Следующий вопрос|Завершить занятие|Продолжить)$/,
    })
    .click();
  await expect(page.getByText('Похожая задача', { exact: true })).toBeVisible();
  await answer(page);
  await page.getByRole('button', { name: 'К мини-тесту' }).click();
  await answer(page, true, false);
  await expect(page.getByText('Ответ принят', { exact: true })).toBeVisible();
  await expect(page.getByText('Верно!', { exact: true })).toHaveCount(0);
  await page
    .getByRole('button', {
      name: /^(Следующий вопрос|Завершить занятие|Продолжить)$/,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Юнит закрыт!' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Следующий юнит' }),
  ).toBeVisible();
  await expect(page.locator('.learn-result-scene')).toBeVisible();
  await noViolations(page, '.lesson-workspace');
  await page.screenshot({
    path: info.outputPath('unit-complete.png'),
    animations: 'disabled',
  });
  await page.getByRole('link', { name: 'К пути', exact: true }).last().click();
  await expect(
    page.getByRole('button', { name: /Обыкновенные дроби. Можно начать/ }),
  ).toBeVisible();
});

test('failed mini-test opens remedial work and offers a fresh test', async ({
  page,
}) => {
  await mockUnitFlow(page, false);
  await enterPractice(page);
  await answer(page);
  await page.getByRole('button', { name: 'К мини-тесту' }).click();
  await answer(page, false);
  await expect(
    page.getByRole('heading', { name: 'Мини-тест: 0 из 1' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Разобрать ошибки' }).click();
  await expect(
    page.getByRole('heading', { name: 'Работа над ошибками', exact: true }),
  ).toBeVisible();
  await answer(page);
  await page.getByRole('button', { name: 'К мини-тесту' }).click();
  await answer(page);
  await expect(
    page.getByRole('heading', { name: 'Юнит закрыт!' }),
  ).toBeVisible();
});

test('early section test retains its deadline and saved answer across reload', async ({
  page,
}) => {
  const snapshot = {
    ...testLearnSession({
      kind: 'section_test',
      questions: [q('s1', 'Число 4 чётное?'), q('s2', 'Число 2 чётное?')],
      unitSlug: null,
    }),
    deadlineAt: new Date(Date.now() + 95_000).toISOString(),
  };
  let complete = false;
  await page.route(sectionPath, (route) => route.fulfill({ json: snapshot }));
  await page.route(`**${root}/sessions/${snapshot.id}`, (route) =>
    route.fulfill({
      json: {
        ...snapshot,
        serverNow: new Date().toISOString(),
      },
    }),
  );
  await page.route(`**${root}/sessions/${snapshot.id}/answers`, (route) => {
    const { itemId, sequence } = route.request().postDataJSON() as {
      itemId: string;
      sequence: number;
    };
    snapshot.answeredItemIds.push(itemId);
    snapshot.sequence = sequence;
    return route.fulfill({
      json: {
        itemId,
        sequence,
        isCorrect: null,
        feedback: null,
        similar: null,
      },
    });
  });
  await page.route(`**${root}/sessions/${snapshot.id}/finish`, (route) => {
    complete = true;
    return route.fulfill({
      json: {
        id: snapshot.id,
        kind: snapshot.kind,
        total: 2,
        correct: 0,
        passed: false,
        unitState: null,
        sectionState: 'rework',
      },
    });
  });
  await page.route(pathRoute, async (route) => {
    if (!complete) return route.fallback();
    const reads = learningReads(undefined, undefined, {
      mathState: 'reopened',
    });
    await route.fulfill({ json: reads['/learn/subjects/math/path'] });
  });
  await page.goto('/path?subject=math');
  await page.getByRole('button', { name: 'Сдать досрочно?' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Начать тест' })
    .click();
  await expect(page.getByRole('timer')).toBeVisible();
  await answer(page, false);
  await expect(
    page.getByRole('heading', { name: 'Число 2 чётное?' }),
  ).toBeVisible();
  const before = await page.getByRole('timer').innerText();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Число 2 чётное?' }),
  ).toBeVisible();
  const after = await page.getByRole('timer').innerText();
  expect(after <= before).toBe(true);
  await answer(page, false);
  await expect(
    page.getByRole('heading', { name: 'Тест секции пока не сдан' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Начать доработку' }),
  ).toBeVisible();
});

test('reading shows paired texts with a single panel for consecutive questions', async ({
  page,
  isMobile,
}) => {
  const snapshot = testLearnSession({
    kind: 'practice',
    unitSlug: 'reading-u01',
    sectionSlug: 'reading-s1',
    questions: [
      learnFixtureQuestion('read-1', 'Что сделал автор?', 'pair'),
      learnFixtureQuestion('read-2', 'Какова главная мысль?', 'pair'),
    ],
  });
  await page.route(`**${root}/sessions/${snapshot.id}`, (route) =>
    route.fulfill({
      json: {
        ...snapshot,
        passages: [
          {
            id: 'pair',
            title: 'Два взгляда',
            kind: 'paired_views',
            paragraphs: null,
            textA: {
              title: 'Первый текст',
              paragraphs: ['Дети посадили сад.'],
            },
            textB: {
              title: 'Второй текст',
              paragraphs: ['Птицы прилетели утром.'],
            },
            attribution: null,
          },
        ],
      },
    }),
  );
  await page.route(`**${root}/sessions/${snapshot.id}/answers`, (route) =>
    route.fulfill({
      json: {
        itemId: 'read-1',
        sequence: 1,
        isCorrect: null,
        feedback: null,
        similar: null,
      },
    }),
  );
  await page.goto(sessionUrl);
  if (isMobile) {
    await expect(page.getByText('Дети посадили сад.')).toBeHidden();
    await page.getByRole('button', { name: 'Текст', exact: true }).click();
  }
  await expect(page.getByText('Дети посадили сад.')).toBeVisible();
  await page.getByRole('button', { name: 'Текст 2' }).click();
  await answer(page);
  await expect(
    page.getByRole('heading', { name: 'Какова главная мысль?' }),
  ).toBeVisible();
  await expect(page.getByText('Птицы прилетели утром.')).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Текст к заданию' }),
  ).toHaveCount(1);
});

test('five confirmed correct answers celebrate once before the sixth question', async ({
  page,
}) => {
  const questions = Array.from({ length: 6 }, (_, index) =>
    q(`even-${String(index + 1)}`, `Число ${String((index + 1) * 2)} чётное?`),
  );
  const snapshot = testLearnSession({ kind: 'practice', questions });
  let accepted = 0;
  await page.route(`**${root}/sessions/${snapshot.id}`, (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.route(`**${root}/sessions/${snapshot.id}/answers`, (route) => {
    const itemId = questions[accepted]?.id;
    accepted++;
    expect(route.request().postDataJSON()).toMatchObject({
      itemId,
      sequence: accepted,
    });
    return route.fulfill({
      json: {
        itemId,
        sequence: accepted,
        isCorrect: true,
        feedback: null,
        similar: null,
      },
    });
  });
  await page.goto(sessionUrl);
  const milestone = page.getByRole('heading', {
    name: '5 верных ответов подряд!',
  });
  for (let i = 0; i < 5; i++) {
    await expect(milestone).toBeHidden();
    await answer(page);
  }
  await expect(milestone).toBeFocused();
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuetext',
    '5 из 6',
  );
  await page
    .getByRole('button', {
      name: /^(Следующий вопрос|Завершить занятие|Продолжить)$/,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Число 12 чётное?' }),
  ).toBeFocused();
  expect(accepted).toBe(5);
});

test('expired test confirms its result exactly once', async ({ page }) => {
  const snapshot = {
    ...testLearnSession({
      kind: 'section_test',
      unitSlug: null,
      questions: [q('expired', 'Число 12 чётное?')],
    }),
    serverNow: '2026-11-27T09:01:00Z',
    deadlineAt: '2026-11-27T09:00:00Z',
  };
  let requests = 0;
  await page.route(`**${root}/sessions/${snapshot.id}`, (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.route(`**${root}/sessions/${snapshot.id}/finish`, (route) => {
    requests++;
    return route.fulfill({
      json: {
        id: snapshot.id,
        kind: snapshot.kind,
        passed: false,
        correct: 0,
        total: 1,
        unitState: null,
        sectionState: 'rework',
      },
    });
  });
  await page.goto(sessionUrl);
  await expect(
    page.getByRole('heading', { name: 'Тест секции пока не сдан' }),
  ).toBeVisible();
  expect(requests).toBe(1);
});

test('a server figure renders and a typed answer is sent as entered', async ({
  page,
}) => {
  const snapshot = testLearnSession({
    kind: 'practice',
    questions: [
      {
        ...q('figure-answer', 'Найди длину отрезка.'),
        answerKind: 'input',
        answerFormat: { kind: 'number', variables: [], tolerance: null },
        options: [],
        figure: {
          version: 1,
          axes: true,
          view: { x: [-1, 5], y: [-1, 3] },
          elements: [
            { type: 'segment', start: [0, 1], end: [3, 1], role: 'unknown' },
          ],
        },
      },
    ],
  });
  await page.route(`**${root}/sessions/${snapshot.id}`, (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.route(`**${root}/sessions/${snapshot.id}/answers`, (route) => {
    expect(route.request().postDataJSON()).toEqual({
      itemId: 'figure-answer',
      sequence: 1,
      answer: '3',
      hintUsed: false,
    });
    return route.fulfill({
      json: {
        itemId: 'figure-answer',
        sequence: 1,
        isCorrect: true,
        similar: null,
        feedback: {
          itemId: 'figure-answer',
          isCorrect: true,
          correctAnswer: '3',
          explanation: null,
          solution: 'Длина равна 3.',
          mistake: null,
        },
      },
    });
  });
  await page.goto(sessionUrl);
  const figure = page.getByRole('figure', { name: 'Рисунок к заданию' });
  await expect(figure.locator('svg').first()).toBeVisible();
  await expect(
    figure.locator('line[style*="--selection-text"]'),
  ).toBeAttached();
  await page.getByRole('textbox', { name: 'Впиши ответ' }).fill('3');
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await expect(page.getByText('Верно!', { exact: true })).toBeVisible();
});

test('diagnostic accepts an unknown answer and opens the personalized path', async ({
  page,
}) => {
  const snapshot = {
    ...testLearnSession({
      kind: 'diagnostic',
      unitSlug: null,
      sectionSlug: null,
      questions: [q('d1', 'Какой это разряд?')],
    }),
    deadlineAt: new Date(Date.now() + 90_000).toISOString(),
  };
  const reads = learningReads();
  let completed = false;
  await page.route(`**${root}/diagnostic/result`, (route) =>
    completed
      ? route.fulfill({ json: reads['/learn/diagnostic/result'] })
      : route.fulfill({
          status: 404,
          json: { error: { code: 'learn_diagnostic_not_found' } },
        }),
  );
  await page.route(`**${root}/diagnostic`, (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.route(`**${root}/sessions/${snapshot.id}`, (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.route(`**${root}/sessions/${snapshot.id}/answers`, (route) => {
    expect(route.request().postDataJSON()).toEqual({
      itemId: 'd1',
      sequence: 1,
      answer: null,
      hintUsed: false,
    });
    return route.fulfill({
      json: {
        itemId: 'd1',
        sequence: 1,
        isCorrect: null,
        feedback: null,
        similar: null,
      },
    });
  });
  await page.route(`**${root}/sessions/${snapshot.id}/finish`, (route) => {
    completed = true;
    return route.fulfill({
      json: {
        id: snapshot.id,
        kind: snapshot.kind,
        passed: true,
        correct: 0,
        total: 1,
        unitState: null,
        diagnostic: reads['/learn/diagnostic/result'],
      },
    });
  });
  await page.goto('/path/diagnostic');
  await page.getByRole('button', { name: 'Начать', exact: true }).click();
  await page.getByRole('button', { name: 'Не знаю' }).click();
  await page
    .getByRole('button', {
      name: /^(Следующий вопрос|Завершить занятие|Продолжить)$/,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Результат диагностики' }),
  ).toBeVisible();
  await expect(page.getByText('Около 30 мин в день')).toBeVisible();
  await page.getByRole('link', { name: 'Перейти к пути' }).click();
  await expect(page.getByRole('combobox', { name: 'Предмет' })).toBeVisible();
});

test('retry after a lost acknowledgment reuses the submitted answer and sequence', async ({
  page,
}) => {
  const snapshot = testLearnSession({
    kind: 'practice',
    questions: [q('retry', 'Число 10 чётное?')],
  });
  const writes: unknown[] = [];
  await page.route(`**${root}/sessions/${snapshot.id}`, (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.route(
    `**${root}/sessions/${snapshot.id}/answers`,
    async (route) => {
      writes.push(route.request().postDataJSON());
      if (writes.length === 1) return route.abort('failed');
      return route.fulfill({
        json: {
          itemId: 'retry',
          sequence: 1,
          isCorrect: true,
          similar: null,
          feedback: {
            itemId: 'retry',
            isCorrect: true,
            correctAnswer: 'А',
            explanation: null,
            solution: '10 делится на 2.',
            mistake: null,
          },
        },
      });
    },
  );
  await page.goto(sessionUrl);
  await answer(page, true, false);
  await expect(page.getByText('Верно!', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByText('Верно!', { exact: true })).toBeVisible();
  expect(writes).toEqual([
    { itemId: 'retry', sequence: 1, answer: 'А', hintUsed: false },
    { itemId: 'retry', sequence: 1, answer: 'А', hintUsed: false },
  ]);
});

test('legacy links redirect and library theory remains read only', async ({
  page,
}) => {
  await installLearnReads(page);
  await page.goto('/homework?subject=grammar');
  await expect(page).toHaveURL('/path?subject=grammar');
  await expect(page.getByRole('combobox', { name: 'Предмет' })).toContainText(
    'Грамматика',
  );
  await page.goto('/assignments');
  await expect(page).toHaveURL('/library');
  await page.getByRole('link', { name: 'Открыть теорию' }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Конспект', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Понятно, дальше' }),
  ).toHaveCount(0);
});

test('four character sets render and locked library scenes pause', async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  for (const [subject, prefix] of [
    ['math', 'pi'],
    ['analogies', 'an'],
    ['grammar', 'gr'],
    ['reading', 'rd'],
  ] as const) {
    await installLearnReads(
      page,
      learningReads(undefined, undefined, { mathState: 'closed' }),
    );
    await page.goto(`/library/${subject}`);
    const scene = page.locator(`.${prefix}_u02.locked`);
    await expect(scene).toBeVisible();
    await expect(scene.locator('svg')).toHaveCSS(
      'filter',
      'grayscale(1) opacity(0.5)',
    );
    await scene.screenshot({
      path: info.outputPath(`scene-${subject}-locked.png`),
      animations: 'disabled',
    });
    const activeKey = subject === 'math' ? 'pi_u01' : `${prefix}_u01`;
    if (subject === 'math') {
      const interactive = page.locator(`.${activeKey}`);
      await interactive.getByRole('button').click();
      await expect(interactive).toHaveClass(/\btap\b/);
      await interactive.screenshot({
        path: info.outputPath(`scene-${subject}-reaction.png`),
        animations: 'disabled',
      });
    } else {
      await page.goto(`/path?subject=${subject}`);
      const interactive = page.locator(
        `[data-learn-node="${subject}-u01"] .${activeKey}`,
      );
      await interactive.getByRole('button').click();
      await expect(interactive).toHaveClass(/\btap\b/);
      await interactive.screenshot({
        path: info.outputPath(`scene-${subject}-reaction.png`),
        animations: 'disabled',
      });
    }
    if (subject === 'math')
      await page.screenshot({
        path: info.outputPath('characters.png'),
        animations: 'disabled',
      });
  }
});
