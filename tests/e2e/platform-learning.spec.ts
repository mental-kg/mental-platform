import { expect, test, type Page } from '@playwright/test';

async function answerQuestions(page: Page, answers: string[]) {
  for (const [index, answer] of answers.entries()) {
    await page.getByRole('radio', { name: answer, exact: true }).check();
    await page
      .getByRole('button', {
        name: index === answers.length - 1 ? 'Проверить ответы' : 'Дальше',
        exact: true,
      })
      .click();
  }
}

test('homework completion survives reload and appears in history', async ({
  page,
}) => {
  await page.goto('/homework?item=math-homework-1');
  await expect(page).toHaveURL(/item=math-homework-1/);
  await answerQuestions(page, ['680 сомов', '37,5%', '12']);
  await expect(
    page.getByRole('heading', { name: '3 из 3 верно' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Разбор ответов' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Проценты и доли', exact: true }),
  ).toBeVisible();
  await page.goto('/progress');
  await expect(
    page.getByRole('heading', { name: 'История занятий' }),
  ).toBeVisible();
  await expect(page.getByText('Проценты и доли').last()).toBeVisible();
});

test('lesson and quick practice complete with explanations', async ({
  page,
}) => {
  await page.goto('/assignments?item=math-lesson-2');
  await page.getByRole('button', { name: 'Перейти к вопросам' }).click();
  await answerQuestions(page, ['5', '210 сомов', '10']);
  await expect(
    page.getByRole('heading', { name: '3 из 3 верно' }),
  ).toBeVisible();
  await page.goto('/');
  await expect(
    page.getByRole('region', { name: 'Твой план на сегодня' }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', {
      name: 'Математика: 2 из 2 тем',
    }),
  ).toHaveAttribute('value', '2');
  await page.reload();
  await expect(
    page.getByRole('progressbar', { name: 'Пройденные уроки', exact: true }),
  ).toHaveAttribute('value', '3');
  await page.goto('/practice');
  await page.getByRole('button', { name: 'Начать практику' }).first().click();
  for (let i = 0; i < 6; i += 1) {
    await page.getByRole('radio').first().check();
    const finish = page.getByRole('button', {
      name: 'Проверить ответы',
      exact: true,
    });
    if (await finish.count()) {
      await finish.click();
      break;
    }
    await page.getByRole('button', { name: 'Дальше', exact: true }).click();
  }
  await expect(
    page.getByRole('heading', { name: /из \d+ верно/ }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/');
  await expect(
    page
      .getByRole('region', { name: 'Твой план на сегодня' })
      .getByRole('status'),
  ).toContainText('1/4 выполнено');
  await page.reload();
  await expect(
    page.getByRole('button', { name: /Математика.*Выполнено/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Математика.*Выполнено/ }).click();
  await expect(
    page.getByRole('link', { name: 'Повторить', exact: true }),
  ).toBeVisible();
});

test('activity navigation follows URL and a repeat regrades without duplicate progress', async ({
  page,
}) => {
  await page.goto('/homework');
  await page
    .getByRole('button', { name: 'Сделать задание', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/item=math-homework-1/);
  await page.getByRole('button', { name: 'К домашним заданиям' }).click();
  await expect(page).toHaveURL(/\/homework$/);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Домашние задания', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Сделать задание', exact: true })
    .first()
    .click();
  await answerQuestions(page, ['680 сомов', '37,5%', '12']);
  await expect(
    page.getByRole('heading', { name: '3 из 3 верно' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Решить ещё раз' }).click();
  await answerQuestions(page, ['720 сомов', '37,5%', '12']);
  await expect(
    page.getByRole('heading', { name: '2 из 3 верно' }),
  ).toBeVisible();
  await expect(
    page.getByText('Верный ответ: 680 сомов', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить подготовку' }).click();
  await expect(page).toHaveURL(/\/homework$/);
  await expect(
    page.getByRole('button', { name: 'Выполнено 1', exact: true }),
  ).toBeVisible();
  await page.goto('/progress');
  await page
    .getByRole('combobox', { name: 'Вид занятия' })
    .selectOption('homework');
  const historyItem = page
    .locator('.platform-progress__history-list li')
    .filter({ hasText: 'Проценты и доли' });
  await expect(historyItem).toHaveCount(1);
  await expect(historyItem).toContainText('2 из 3 верно');
});

test('profile changes persist and update preparation goal', async ({
  page,
}) => {
  await page.goto('/settings');
  await page.getByRole('textbox', { name: 'Имя', exact: true }).fill('Алина');
  await page
    .getByRole('spinbutton', { name: 'Цель по баллам ОРТ', exact: true })
    .fill('210');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(
    page.getByText('Профиль сохранён', { exact: true }),
  ).toBeVisible();
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Иду к 210 баллам ОРТ' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Иду к 210 баллам ОРТ' }),
  ).toBeVisible();
  await page.goto('/settings');
  await expect(
    page.getByRole('textbox', { name: 'Имя', exact: true }),
  ).toHaveValue('Алина');
});

test('storage failure keeps profile edits and does not claim success', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const setLocalItem = localStorage.setItem.bind(localStorage);
    const setSessionItem = sessionStorage.setItem.bind(sessionStorage);
    let blocked = false;
    window.addEventListener('test:block-storage', () => {
      blocked = true;
    });
    window.addEventListener('test:restore-storage', () => {
      blocked = false;
    });
    Storage.prototype.setItem = function (key, value) {
      if (blocked && key.startsWith('mental-learning-demo:'))
        throw new DOMException('Unavailable', 'QuotaExceededError');
      if (this === localStorage) setLocalItem(key, value);
      else setSessionItem(key, value);
    };
  });
  await page.goto('/settings');
  await page.getByRole('textbox', { name: 'Имя', exact: true }).fill('Алина');
  await page.evaluate(() =>
    window.dispatchEvent(new Event('test:block-storage')),
  );
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(
    page.getByText('Не удалось сохранить профиль', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Профиль сохранён', { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole('textbox', { name: 'Имя', exact: true }),
  ).toHaveValue('Алина');
  await page.evaluate(() =>
    window.dispatchEvent(new Event('test:restore-storage')),
  );
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(
    page.getByText('Профиль сохранён', { exact: true }),
  ).toBeVisible();
});
