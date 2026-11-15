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
