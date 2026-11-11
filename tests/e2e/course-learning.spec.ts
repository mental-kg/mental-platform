import { expect, test, type Page } from '@playwright/test';

async function start(page: Page) {
  await page.goto('/courses/lesson-preview');
  await page.getByRole('button', { name: 'Начать урок', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Целое можно разделить' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Процент — одна сотая' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await page.getByRole('button', { name: 'К вопросам', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Какая часть фигуры закрашена?' }),
  ).toBeVisible();
}
async function answer(page: Page, name: string, expected = 'Верно!') {
  await page.getByRole('radio', { name, exact: false }).check();
  await page.getByRole('button', { name: 'Проверить', exact: true }).click();
  await expect(page.getByText(expected, { exact: true })).toBeVisible();
}
test('lesson teaches, checks, restores after reload, repeats errors and reports first-attempt accuracy', async ({
  page,
}, testInfo) => {
  await start(page);
  await expect(
    page.getByRole('button', { name: 'Проверить', exact: true }),
  ).toBeDisabled();
  await answer(page, '10%', 'Не совсем');
  await settleMotion(page);
  await page.screenshot({
    path: `.impeccable/review/lesson-motion-${testInfo.project.name}-incorrect.png`,
    fullPage: true,
  });
  await page.reload();
  await expect(page.getByText('Не совсем', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Почему?', exact: true }).click();
  await expect(
    page.getByRole('dialog').locator('.lesson-dialog__description .katex'),
  ).not.toHaveCount(0);
  await expect(
    page
      .getByRole('dialog')
      .locator('.lesson-dialog__description annotation')
      .last(),
  ).toHaveText('100\\% \\div  4 = 25\\%');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Почему?', exact: true }),
  ).toBeFocused();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  for (const name of [
    'Первая фигура',
    '30 учеников',
    '600 сом',
    'Вторая фигура',
  ]) {
    await answer(page, name);
    await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  }
  await expect(
    page.getByRole('heading', { name: 'Закрепим сложные моменты' }),
  ).toBeVisible();
  await expect(page.locator('.lesson-review-art__arrows')).toHaveCSS(
    'animation-name',
    'lesson-review-turn',
  );
  await expect(page.locator('.lesson-review-art__arrows')).toHaveCSS(
    'animation-iteration-count',
    'infinite',
  );
  await expect(page.locator('.lesson-review-art__arrows')).toHaveCSS(
    'animation-play-state',
    'running',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.lesson-review-art__arrows')).toHaveCSS(
    'animation-name',
    'none',
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await settleMotion(page);
  await page.screenshot({
    path: `.impeccable/review/lesson-motion-${testInfo.project.name}-review.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Повторить ошибки' }).click();
  await answer(page, '25%');
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Урок завершён!' }),
  ).toBeVisible();
  await expect(page.locator('.lesson-result__stats')).toContainText('80%');
  await expect(
    page.getByText(/демонстрацион|Можно повторить урок в любое время/i),
  ).toHaveCount(0);
  await settleMotion(page);
  await page.screenshot({
    path: `.impeccable/review/lesson-motion-${testInfo.project.name}-result.png`,
    fullPage: true,
  });
  await expect(page.locator('.lesson-result__stats')).toContainText('4 из 5');
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Урок завершён!' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Вернуться к курсу', exact: true })
    .click();
  await expect(page).toHaveURL(/assignments\?section=math_choice/);
  await page.goto('/courses/lesson-preview');
  await page.getByRole('button', { name: 'Повторить урок' }).click();
  await expect(
    page.getByRole('button', { name: 'Начать урок', exact: true }),
  ).toBeVisible();
});

test('lesson preserves the selected answer on storage failure and allows a safe retry', async ({
  page,
}) => {
  await observeSounds(page);
  await start(page);
  await page.evaluate(() => {
    const original = localStorage.setItem.bind(localStorage);
    Storage.prototype.setItem = function (key, value) {
      if (key === 'mental-course-preview:v1')
        throw new DOMException('quota', 'QuotaExceededError');
      original(key, value);
    };
  });
  await page.getByRole('radio', { name: '25%' }).check();
  await page.getByRole('button', { name: 'Проверить', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Не удалось сохранить шаг',
  );
  await expect(page.getByText('Верно!', { exact: true })).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-audio-notes');
  await expect(page.getByRole('radio', { name: '25%' })).toBeChecked();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Какая часть фигуры закрашена?' }),
  ).toBeVisible();
  await answer(page, '25%');
});

test('lesson supports exit confirmation, narrow layout and reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await expect(page.locator('.lesson-question')).toHaveCSS(
    'animation-name',
    'none',
  );
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Выйти из урока' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Остаться', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Выйти из урока' }),
  ).toBeFocused();
  await page.getByRole('button', { name: 'Меню урока' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'Три объяснения, пять вопросов',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Меню урока' })).toBeFocused();
});

test('reading theory from course entry preserves an answered question', async ({
  page,
}) => {
  await start(page);
  await answer(page, '25%');
  await page.goto('/courses/lesson-preview?entry=theory');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page
      .getByRole('dialog')
      .locator('.lesson-dialog__description annotation')
      .last(),
  ).toHaveText('100\\% \\div  4 = 25\\%');
  await page.getByRole('button', { name: 'Закрыть окно' }).click();
  await expect(page.getByText('Верно!', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: '25%' })).toBeChecked();
});

async function settleMotion(page: Page) {
  await page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) => animation.effect?.getTiming().iterations !== Infinity,
        )
        .map((animation) => animation.finished.catch(() => {})),
    );
  });
}

test('lesson sounds follow confirmed answers, respect mute and stay silent after reload', async ({
  page,
}) => {
  await observeSounds(page);
  await start(page);
  await expect(
    page.getByRole('button', { name: 'Выключить звук' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await answer(page, '10%', 'Не совсем');
  await expect(page.locator('html')).toHaveAttribute('data-audio-notes', '2');
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await answer(page, 'Первая фигура');
  await expect(page.locator('html')).toHaveAttribute('data-audio-notes', '4');
  await page.getByRole('button', { name: 'Выключить звук' }).click();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await answer(page, '30 учеников');
  await expect(page.locator('html')).toHaveAttribute('data-audio-notes', '4');
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Включить звук' }),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('html')).not.toHaveAttribute('data-audio-notes');
  await page.getByRole('button', { name: 'Включить звук' }).click();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await answer(page, '600 сом');
  await expect(page.locator('html')).toHaveAttribute('data-audio-notes', '2');
  await page
    .getByRole('button', { name: 'Выйти из урока', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Выйти из урока', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-audio-closed',
    'true',
  );
});

async function observeSounds(page: Page) {
  await page.addInitScript(() => {
    const NativeAudio = window.AudioContext;
    window.AudioContext = class extends NativeAudio {
      override close() {
        document.documentElement.dataset.audioClosed = 'true';
        return super.close();
      }
      override createOscillator() {
        const root = document.documentElement;
        root.dataset.audioNotes = String(
          Number(root.dataset.audioNotes ?? 0) + 1,
        );
        return super.createOscillator();
      }
    };
  });
}
