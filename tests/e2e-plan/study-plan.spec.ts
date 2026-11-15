import { expect, test, type Page } from '../fixtures/platform-test';

test.beforeEach(async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(
    info.project.name.includes('mobile')
      ? { width: 390, height: 844 }
      : { width: 1440, height: 1000 },
  );
});
async function practice(page: Page) {
  await page.goto('/homework?view=list&mission=all');
  await page.getByRole('button', { name: /Находим долю от числа/ }).click();
  await page
    .getByRole('button', { name: 'Начать практику', exact: true })
    .click();
}
async function answer(page: Page, value: string) {
  await page.getByRole('radio', { name: value, exact: true }).check();
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await expect(page.getByText('Верно!', { exact: true })).toBeVisible();
}
async function finishPractice(page: Page) {
  await answer(page, '7');
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await answer(page, '16');
  await page
    .getByRole('button', { name: 'Завершить задание', exact: true })
    .click();
}
async function finishTheory(page: Page) {
  await page
    .getByRole('button', { name: 'Начать изучение', exact: true })
    .click();
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await page
    .getByRole('button', { name: 'Завершить теорию', exact: true })
    .click();
}

test('topic opens path, task opens entry and subsequent steps skip entry', async ({
  page,
}, info) => {
  await page.goto('/homework');
  await page
    .getByRole('button', { name: 'Начать тему', exact: true })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/view=path/);
  await expect(page.getByText('Изменить', { exact: true })).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Читать теорию', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText('Доли и проценты');
  await page.screenshot({
    path: `.impeccable/review/plan-lesson-${info.project.name}-entry.png`,
    scale: 'css',
  });
  await page
    .getByRole('button', { name: 'Начать изучение', exact: true })
    .click();
  const slider = page.getByRole('slider', { name: 'Количество частей' });
  await slider.fill('4');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Продолжить обучение', exact: true })
    .click();
  await expect(slider).toHaveValue('4');
  await expect(page.getByRole('img')).toHaveAttribute(
    'aria-label',
    '4 из 8 равных частей, 50% целого',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.plan-fraction-piece').first()).toHaveCSS(
    'animation-name',
    'none',
  );
  await expect(
    page.locator('.plan-theory-formula .katex .mfrac'),
  ).toBeVisible();
  await page.screenshot({
    path: `.impeccable/review/plan-lesson-${info.project.name}-theory.png`,
    scale: 'css',
  });
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await page
    .getByRole('button', { name: 'Завершить теорию', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText(
    'Теперь попробуем на практике',
  );
  await page
    .getByRole('button', { name: 'Перейти к практике', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Начать практику', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('radio', { name: '7', exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('.plan-practice .num').filter({ hasText: /^7$/ }),
  ).toBeVisible();
  await page.screenshot({
    path: `.impeccable/review/plan-lesson-${info.project.name}-practice.png`,
    scale: 'css',
  });
  await finishPractice(page);
  await expect(page.getByRole('status')).toContainText('Готово!');
  await page.screenshot({
    path: `.impeccable/review/plan-lesson-${info.project.name}-result.png`,
    scale: 'css',
  });
  await page
    .getByRole('button', { name: 'Перейти к проверке', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Начать практику', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('radio', { name: '600 сомов', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Выйти к плану', exact: true })
    .click();
  await page.getByRole('button', { name: 'Обзор', exact: true }).click();
  await page.reload();
  await expect(page.locator('.plan-unit').first()).toContainText(
    '2 из 3 заданий завершено',
  );
  await page
    .getByRole('button', { name: 'Продолжить тему', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Начать задание', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    'Проверяем доли и проценты',
  );
});

test('individual feedback, retry and sound preference work without false completion', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const NativeAudio = window.AudioContext;
    window.AudioContext = class extends NativeAudio {
      override createOscillator() {
        const root = document.documentElement;
        root.dataset.notes = String(Number(root.dataset.notes ?? 0) + 1);
        return super.createOscillator();
      }
    };
  });
  await practice(page);
  await expect(
    page.getByRole('button', { name: 'Проверить ответ', exact: true }),
  ).toBeDisabled();
  await page.getByRole('radio', { name: '4', exact: true }).check();
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await expect(page.getByText('Не совсем', { exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-notes', '2');
  await page.screenshot({
    path: `.impeccable/review/plan-lesson-${info.project.name}-feedback.png`,
    animations: 'disabled',
    scale: 'css',
  });
  await page
    .getByRole('button', { name: 'Выключить звук', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Попробовать ещё раз', exact: true })
    .click();
  await finishPractice(page);
  await expect(page.getByRole('status')).toContainText('Готово!');
  await expect(page.locator('html')).toHaveAttribute('data-notes', '2');
  await page
    .getByRole('button', { name: 'Вернуться к плану', exact: true })
    .click();
  await page.getByRole('button', { name: /Завершено 1/ }).click();
  await expect(page.getByRole('table')).toContainText('Находим долю от числа');
  await page.reload();
  await page.getByRole('button', { name: /Завершено 1/ }).click();
  await page.getByRole('button', { name: /Находим долю от числа/ }).click();
  await page
    .getByRole('button', { name: 'Начать практику', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Включить звук', exact: true }),
  ).toBeVisible();
});

test('API failure retains the last correct answer and retries the commit', async ({
  page,
}) => {
  await practice(page);
  await page.route('**/auth-api/study-plan', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fulfill({ status: 503, json: { error: { code: 'db_busy' } } });
  });
  await finishPractice(page);
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить');
  await expect(
    page.getByRole('radio', { name: '16', exact: true }),
  ).toBeChecked();
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.unroute('**/auth-api/study-plan');
  await page
    .getByRole('button', { name: 'Завершить задание', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Готово!');
});

test('reading and analogy have interactive explanations and exit confirmation', async ({
  page,
}, info) => {
  await page.goto('/homework');
  await page
    .getByRole('button', { name: 'Начать тему', exact: true })
    .nth(1)
    .click();
  await page
    .getByRole('button', { name: 'Читать теорию', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Начать изучение', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Листья задерживают пыль.', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Листья задерживают пыль.', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({
    path: `.impeccable/review/plan-lesson-${info.project.name}-reading.png`,
    scale: 'css',
  });
  await page.getByRole('button', { name: 'Закрыть окно', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Вернуться к плану?' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Продолжить обучение', exact: true })
    .click();
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Выйти к плану', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Читать теорию', exact: true }),
  ).toBeFocused();
  await page.getByRole('button', { name: 'Обзор', exact: true }).click();
  await page
    .getByRole('button', { name: 'Начать тему', exact: true })
    .nth(2)
    .click();
  await page
    .getByRole('button', { name: 'Читать теорию', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Начать изучение', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Поменять порядок слов', exact: true })
    .click();
  await expect(page.getByRole('img')).toHaveAttribute(
    'aria-label',
    'Гнездо — дом для птицы. Улей — дом для пчелы.',
  );
  await page.screenshot({
    path: `.impeccable/review/plan-lesson-${info.project.name}-analogy.png`,
    scale: 'css',
  });
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('journey keeps ordered expansion and hides overview heading', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/homework?view=path&mission=all');
  await expect(page.locator('.plan-heading')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Читать теорию', exact: true })
    .click();
  await finishTheory(page);
  await page
    .getByRole('button', { name: 'Вернуться к плану', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Повторить задание', exact: true }),
  ).toBeFocused();
  await page.locator('.plan-road__node').nth(2).click();
  await expect(page.locator('.plan-task-stack > :nth-child(3)')).toContainClass(
    'plan-selected',
  );
  await expect(page.locator('.plan-traveler__float')).toHaveCSS(
    'animation-iteration-count',
    'infinite',
  );
  await expect(page.getByText('Изменить', { exact: true })).toHaveCount(0);
  await page.screenshot({
    path: `.impeccable/review/study-plan-${info.project.name}-journey.png`,
    animations: 'disabled',
    scale: 'css',
  });
});

test('video theory plays real media, supports controls and leads straight to practice', async ({
  page,
}, info) => {
  await page.goto('/homework?view=path&mission=fractions');
  await page
    .getByRole('button', { name: 'Читать теорию', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Смотреть видеоурок', exact: true })
    .click();
  const player = page.getByRole('region', { name: /Видеоурок:/ });
  const video = page.locator('.video-player video');
  await expect(player).toBeVisible();
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.duration))
    .toBeGreaterThan(40);
  expect(
    await video.evaluate((element: HTMLVideoElement) => element.paused),
  ).toBe(true);
  await expect(
    page.getByRole('button', { name: 'Завершить теорию' }),
  ).toBeDisabled();
  await player
    .getByRole('button', { name: 'Воспроизвести видео', exact: true })
    .click();
  await expect
    .poll(() =>
      video.evaluate((element: HTMLVideoElement) => element.currentTime),
    )
    .toBeGreaterThan(0.2);
  await player.getByRole('button', { name: 'Приостановить видео' }).click();
  await player.getByRole('button', { name: 'Выключить звук видео' }).click();
  expect(
    await video.evaluate((element: HTMLVideoElement) => element.muted),
  ).toBe(true);
  await player.getByRole('button', { name: 'Субтитры' }).click();
  expect(
    await video.evaluate(
      (element: HTMLVideoElement) => element.textTracks[0]?.mode,
    ),
  ).toBe('hidden');
  await player
    .getByRole('button', { name: 'Скорость воспроизведения' })
    .click();
  await player.getByRole('button', { name: '1.5×', exact: true }).click();
  expect(
    await video.evaluate((element: HTMLVideoElement) => element.playbackRate),
  ).toBe(1.5);
  await page.getByRole('button', { name: /Переводим в проценты/ }).click();
  await expect
    .poll(() =>
      video.evaluate((element: HTMLVideoElement) => element.currentTime),
    )
    .toBeGreaterThan(20);
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.seeking))
    .toBe(false);
  const currentChapter = page.locator('.video-lesson__chapters [aria-current]');
  await expect(currentChapter).toHaveCount(1);
  await expect(currentChapter).toContainText('Переводим в проценты');
  await page.screenshot({
    path: `.impeccable/review/plan-video-${info.project.name}.png`,
    animations: 'disabled',
    scale: 'css',
  });
  await player.getByRole('button', { name: 'На весь экран' }).click();
  await expect(player).toHaveJSProperty(
    'clientWidth',
    await page.evaluate(() => innerWidth),
  );
  await player
    .getByRole('button', { name: 'Выйти из полноэкранного режима' })
    .click();
  await player.getByRole('button', { name: 'Продолжить видео' }).click();
  await page.getByRole('button', { name: 'Интерактивно', exact: true }).click();
  expect(
    await video.evaluate((element: HTMLVideoElement) => element.paused),
  ).toBe(true);
  await page.getByRole('button', { name: 'Видео', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('heading', { name: 'Вернуться к плану?' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Продолжить обучение', exact: true })
    .click();
  await expect
    .poll(() =>
      video.evaluate((element: HTMLVideoElement) => element.currentTime),
    )
    .toBeGreaterThan(20);
  const seek = player.getByRole('slider', { name: 'Позиция видео' });
  await seek.focus();
  await seek.press('End');
  // Leave the terminal frame before replaying, so playback does not restart.
  for (let i = 0; i < 50; i++) await seek.press('ArrowLeft');
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.seeking))
    .toBe(false);
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.ended))
    .toBe(false);
  await player.getByRole('button', { name: 'Продолжить видео' }).click();
  await expect(
    page.getByRole('button', { name: 'Завершить теорию' }),
  ).toBeEnabled({ timeout: 10000 });
  await page.getByRole('button', { name: 'Завершить теорию' }).click();
  await page.getByRole('button', { name: 'Перейти к практике' }).click();
  await expect(
    page.getByRole('radio', { name: '7', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Начать практику', exact: true }),
  ).toHaveCount(0);
});

test('failed video can be retried or replaced by interactive theory', async ({
  page,
  context,
}) => {
  await context.route('**/fractions.mp4*', (route) =>
    new URL(route.request().url()).searchParams.has('url')
      ? route.continue()
      : route.abort(),
  );
  await page.goto('/homework?view=path&mission=fractions');
  await page
    .getByRole('button', { name: 'Читать теорию', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Смотреть видеоурок', exact: true })
    .click();
  await expect(page.getByRole('alert')).toHaveText(
    'Не удалось загрузить видео.',
  );
  await expect(
    page.getByRole('button', { name: 'Завершить теорию' }),
  ).toBeDisabled();
  await context.unroute('**/fractions.mp4*');
  await page
    .getByRole('button', { name: 'Попробовать снова', exact: true })
    .click();
  await expect
    .poll(() =>
      page
        .locator('video')
        .evaluate((element: HTMLVideoElement) => element.readyState),
    )
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Интерактивно', exact: true }).click();
  await expect(
    page.getByRole('slider', { name: 'Количество частей' }),
  ).toBeVisible();
});

test('mission dialog returns keyboard focus and mobile layout fits 320px', async ({
  page,
}) => {
  await page.goto('/homework?view=path&mission=daily');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: /План на день/ }).click();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: /План на день/ }),
  ).toBeFocused();
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('plan keeps topics open, uses the shared dropdown and pauses SVG loops outside the viewport', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/homework');
  await expect(
    page.getByRole('heading', { name: 'Мой план', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Подготовка к ОРТ, шаг за шагом', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Учитесь в своём темпе', { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText(/Теория помогает разобраться/)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /Свернуть|Развернуть/ }),
  ).toHaveCount(0);
  await expect(page.locator('.plan-unit__heading button')).toHaveCount(0);
  await expect(page.locator('.plan-unit__body')).toHaveCount(3);
  const kimi = page.locator('.plan-companion__kimi');
  const flag = page.locator('.plan-companion__flag > path').last();
  await expect(kimi).toHaveCSS('animation-iteration-count', 'infinite');
  await expect(kimi).toHaveCSS('animation-play-state', 'running');
  await expect(flag).toHaveCSS('animation-play-state', 'running');
  const viewport = page.viewportSize();
  if (viewport) await page.setViewportSize({ ...viewport, height: 520 });
  await page.locator('.plan-unit').last().scrollIntoViewIfNeeded();
  await expect(kimi).toHaveCSS('animation-play-state', 'paused');
  await expect(flag).toHaveCSS('animation-play-state', 'paused');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  if (viewport) await page.setViewportSize(viewport);
  await expect(kimi).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(kimi).toHaveCSS('animation-name', 'none');
  await expect(flag).toHaveCSS('animation-name', 'none');
  const subject = page.getByRole('combobox', { name: 'Предмет', exact: true });
  await subject.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.screenshot({
    path: `.impeccable/review/study-plan-${testInfo.project.name}-dropdown.png`,
    scale: 'css',
  });
  await page.getByRole('option', { name: 'Математика', exact: true }).click();
  await expect(subject).toBeFocused();
  await expect(page.locator('.plan-unit')).toHaveCount(1);
  await expect(page.locator('.plan-unit__body')).toBeVisible();
});
