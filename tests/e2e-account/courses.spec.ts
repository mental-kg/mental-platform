import type { PracticeAttempt } from '../../src/pages/platform-home/model/practice/schema';
import { expect, test } from '../fixtures/platform-test';

test.use({
  storageState: {
    cookies: [
      {
        name: 'mental_auth_demo',
        value: 'student',
        domain: '127.0.0.1',
        path: '/',
        expires: -1,
        httpOnly: false,
        secure: false,
        sameSite: 'Lax',
      },
    ],
    origins: [],
  },
});

test('loads lessons from the course API and confirms completion only after the response', async ({
  page,
}) => {
  const course = {
    id: 'reading-main',
    title: 'Курс чтения',
    subject: 'reading',
    published: true,
  };
  const lesson = {
    id: 'reading-example',
    title: 'Главная мысль текста',
    kind: 'lesson',
    minutes: 5,
    ready: true,
    questionsAvailable: 1,
  };
  await page.route('**/auth-api/courses', (route) =>
    route.fulfill({
      json: { items: [{ ...course, unitCount: 1, lessonCount: 2 }] },
    }),
  );
  await page.route('**/auth-api/courses/reading-main', (route) =>
    route.fulfill({
      json: {
        ...course,
        units: [
          { id: 'main-idea', title: 'Понимание текста', lessons: [lesson] },
        ],
        final: {
          ...lesson,
          id: 'reading-final',
          title: 'Итоговый тест',
          kind: 'final',
        },
      },
    }),
  );
  await page.route('**/auth-api/lessons/reading-example', (route) =>
    route.fulfill({
      json: {
        ...lesson,
        courseId: course.id,
        questions: [
          {
            id: 'main-question',
            stem: 'О чём этот текст?',
            passageId: 'garden',
            options: [
              { id: 'А', text: 'О саде' },
              { id: 'Б', text: 'О горах' },
            ],
          },
        ],
        passages: [
          {
            id: 'garden',
            title: 'Школьный сад',
            paragraphs: ['Ученики посадили яблони.'],
          },
        ],
      },
    }),
  );
  let submits = 0;
  await page.route(
    '**/auth-api/learning/activities/complete',
    async (route) => {
      expect(route.request().postDataJSON()).toEqual({
        kind: 'lesson',
        itemId: lesson.id,
        answers: { 'main-question': 'А' },
      });
      if (submits++ === 0) {
        await route.fulfill({ status: 503 });
        return;
      }
      await route.fulfill({
        json: {
          correct: 1,
          total: 1,
          completed: true,
          explanations: [
            {
              questionId: 'main-question',
              correctOptionId: 'А',
              explanation: 'В тексте говорится о школьном саде.',
            },
          ],
        },
      });
    },
  );

  await page.goto('/assignments');
  await page.getByRole('link', { name: /Курс чтения/ }).click();
  await page.getByRole('link', { name: lesson.title }).click();
  await expect(page).toHaveTitle('Главная мысль текста · mental');
  await expect(page.getByText('Ученики посадили яблони.')).toBeVisible();
  await page.getByRole('radio', { name: 'О саде' }).check();
  const submit = page.getByRole('button', { name: 'Отправить ответы' });
  await submit.click();
  await expect(page.getByRole('alert')).toContainText(
    'Не удалось сохранить ответы',
  );
  await expect(page.getByText('Занятие завершено')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'О саде' })).toBeChecked();
  await submit.click();
  await expect(page.getByRole('status')).toContainText('1 из 1 верно');
  await page.getByText('Разбор ответов').click();
  await expect(
    page.getByText('В тексте говорится о школьном саде.'),
  ).toBeVisible();
});

test('a reading attempt waits for its server passage before showing the question', async ({
  page,
}) => {
  const id = '3377f16e-a85b-4b7d-a0ec-968b35354214';
  await page.route(`**/auth-api/practice/attempts/${id}`, (route) =>
    route.fulfill({
      json: {
        id,
        setId: 'reading-practice',
        subjectId: 'reading',
        title: 'Практика чтения',
        minutes: 2,
        number: 1,
        status: 'active',
        startedAt: '2026-11-14T12:00:00Z',
        finishedAt: null,
        questions: [
          {
            id: 'garden-1',
            position: 1,
            topic: 'Главная мысль',
            prompt: 'О чём текст?',
            stem: 'О чём текст?',
            columnA: null,
            columnB: null,
            options: [
              { id: 'А', text: 'О саде' },
              { id: 'Б', text: 'О поездке' },
            ],
            review: null,
          },
        ],
        progress: { answered: 0, correct: 0, total: 1 },
        result: null,
      },
    }),
  );
  let requests = 0;
  await page.route(`**/auth-api/practice/attempts/${id}/passages`, (route) => {
    if (requests++ === 0) return route.fulfill({ status: 503 });
    return route.fulfill({
      json: {
        attemptId: id,
        questions: [{ questionId: 'garden-1', passageId: 'garden' }],
        passages: [
          {
            id: 'garden',
            kind: 'standalone',
            title: 'Школьный сад',
            paragraphs: ['Ученики посадили яблони.'],
            textA: null,
            textB: null,
            attribution: null,
          },
        ],
      },
    });
  });
  await page.goto(`/practice?attempt=${id}`);
  await expect(page.getByRole('alert')).toContainText(
    'Не удалось загрузить текст',
  );
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByRole('button', { name: 'Повторить', exact: true }).click();
  await expect(page.getByText('Ученики посадили яблони.')).toBeVisible();
  await expect(page.getByRole('radio', { name: /О саде/ })).toBeEnabled();
});

for (const setId of [
  'reading-practice',
  'reading-pair-practice',
  'reading-exam-practice',
]) {
  test(`${setId} associates each question with its passage and server explanation`, async ({
    page,
  }, testInfo) => {
    if (testInfo.project.name.includes('mobile'))
      await page.setViewportSize({ width: 360, height: 780 });
    const id = '4477f16e-a85b-4b7d-a0ec-968b35354214';
    const paired = setId === 'reading-pair-practice';
    let state: PracticeAttempt = {
      id,
      setId,
      subjectId: 'reading',
      title: 'Практика чтения',
      minutes: 6,
      number: 1,
      status: 'active',
      startedAt: '2026-11-16T00:00:00Z',
      finishedAt: null,
      result: null,
      progress: { answered: 0, correct: 0, total: 2 },
      questions: [1, 2].map((n) => ({
        id: `q${String(n)}`,
        position: n,
        topic: 'Чтение',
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
    await page.route(`**/auth-api/practice/attempts/${id}`, (route) =>
      route.fulfill({ json: state }),
    );
    await page.route(`**/auth-api/practice/attempts/${id}/passages`, (route) =>
      route.fulfill({
        json: {
          attemptId: id,
          questions: [
            { questionId: 'q2', passageId: 'p2' },
            { questionId: 'q1', passageId: 'p1' },
          ],
          passages: [2, 1].map((n) => ({
            id: `p${String(n)}`,
            kind: paired ? 'pair' : 'standalone',
            title: `Отрывок ${String(n)}`,
            attribution: null,
            paragraphs: paired ? null : [`Содержание отрывка ${String(n)}.`],
            textA: paired
              ? {
                  title: 'Текст А',
                  paragraphs: [`Первая позиция отрывка ${String(n)}.`],
                }
              : null,
            textB: paired
              ? {
                  title: 'Текст Б',
                  paragraphs: [`Вторая позиция отрывка ${String(n)}.`],
                }
              : null,
          })),
        },
      }),
    );
    await page.route(
      `**/auth-api/practice/attempts/${id}/answers`,
      async (route) => {
        const input: unknown = route.request().postDataJSON();
        expect(input).toEqual({ questionId: 'q1', optionId: 'А' });
        const review = {
          selectedOptionId: 'А' as const,
          correct: true,
          correctOptionId: 'А' as const,
          correctText: 'Первый ответ',
          explanation: 'Вывод подтверждается первым отрывком.',
          explanationKind: 'solution' as const,
          mistake: null,
          solution: 'Автор прямо указывает на этот вывод.',
        };
        state = {
          ...state,
          progress: { answered: 1, correct: 1, total: 2 },
          questions: state.questions.map((q) =>
            q.id === 'q1' ? { ...q, review } : q,
          ),
        };
        await route.fulfill({
          json: { questionId: 'q1', review, progress: state.progress },
        });
      },
    );
    await page.goto(`/practice?attempt=${id}`);
    await expect(page.getByText('Отрывок 1', { exact: true })).toBeVisible();
    await expect(page.getByText('Отрывок 2', { exact: true })).toHaveCount(0);
    await expect(
      page.getByText(
        paired ? 'Первая позиция отрывка 1.' : 'Содержание отрывка 1.',
      ),
    ).toBeVisible();
    if (paired)
      await expect(page.getByText('Вторая позиция отрывка 1.')).toBeVisible();
    await page.getByRole('radio', { name: 'А. Первый ответ' }).check();
    await page.getByRole('button', { name: 'Проверить ответ' }).click();
    await page.getByRole('button', { name: 'Почему?' }).click();
    await expect(page.getByRole('dialog')).toContainText(
      'Вывод подтверждается первым отрывком.',
    );
    await page.getByRole('button', { name: 'Понятно', exact: true }).click();
    await page.getByRole('button', { name: 'Следующий вопрос' }).click();
    await expect(
      page.getByRole('heading', { name: 'Вопрос 2', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Отрывок 2', { exact: true })).toBeVisible();
    await expect(page.getByText('Отрывок 1', { exact: true })).toHaveCount(0);
    await expect(
      page.getByText(
        paired ? 'Первая позиция отрывка 2.' : 'Содержание отрывка 2.',
      ),
    ).toBeVisible();
    if (paired)
      await expect(page.getByText('Вторая позиция отрывка 2.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Отрывок 2', { exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
