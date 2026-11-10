import { test, expect } from '@playwright/test';
import seed from '../../src/pages/main-ort/data/exam.json' with { type: 'json' };
test.setTimeout(120000);
test('development report fixtures cover free and premium without changing the real attempt', async ({
  page,
}) => {
  await page.goto('/ort/report-demo');
  await expect(page.getByText('Демонстрационные данные').first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Возможности ИИ в подготовке' }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Начать заново' })).toHaveCount(
    0,
  );
  for (const text of [
    'Посмотри, как распределились ошибки, разбери решения и начни подготовку с нужных тем',
    'Результаты по темам и приоритеты для подготовки',
    'Посмотри, на каких заданиях ты задержался',
    'Пример плана подготовки · занятия в демо',
  ])
    await expect(page.getByText(text)).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--destructive')
        .trim(),
    ),
  ).toBe('#ff4747');
  await page.getByRole('button', { name: 'Много ошибок' }).click();
  await expect(page.locator('.report-question')).toHaveCount(8);
  await expect(page.getByText('30 октября 2026 г.')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Раздел' }).click();
  await page
    .getByRole('option', { name: seed.sections[1]?.title ?? '' })
    .click();
  await expect(page.locator('.report-question')).toHaveCount(2);
  await expect(
    page.locator('.report-question-heading small').first(),
  ).toHaveText(seed.sections[1]?.title ?? '');
  await page.getByRole('combobox', { name: 'Раздел' }).click();
  await page.getByRole('option', { name: 'Все разделы' }).click();
  await page.locator('.report-question summary').nth(1).click();
  await expect(
    page.locator('.report-question').nth(1).locator('.report-answer-card'),
  ).toHaveCount(2);
  await expect(
    page
      .locator('.report-question')
      .nth(1)
      .locator('.report-answer-card[data-outcome="incorrect"]'),
  ).toBeVisible();
  await expect(
    page.locator('.report-question').nth(1).locator('.report-explanation'),
  ).toContainText('Объяснение');
  await page
    .locator('.report-question')
    .nth(1)
    .getByRole('button', { name: 'Показать всё решение' })
    .click();
  await expect(
    page
      .locator('.report-question')
      .nth(1)
      .locator('.report-explanation .katex')
      .first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Premium', exact: true }).click();
  await page.locator('.report-skill-row').first().click();
  await page.getByRole('button', { name: 'Смотреть задания' }).click();
  await expect(page.getByRole('combobox', { name: 'Тема' })).not.toContainText(
    'Все темы',
  );
  await page.locator('.report-question summary').first().click();
  const practice = page
    .locator('#report-review')
    .getByRole('button', { name: 'Потренировать тему' });
  await practice.click();
  await expect(page.getByRole('dialog')).toContainText('Демо занятия');
  await page.keyboard.press('Escape');
  await expect(practice).toBeFocused();
  await expect(
    page.getByText(
      'Это твоя первая попытка. После следующей проверки здесь появится сравнение.',
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Обычная попытка' }).click();
  await expect(page.locator('.report-trend-point')).toHaveCount(3);
});

test('math explanations reveal real steps and comparison numerals use KaTeX', async ({
  page,
}) => {
  await page.goto('/ort/report-demo');
  await page.getByRole('button', { name: 'Premium', exact: true }).click();
  const question = page.locator('.report-question').first();
  await question.locator('summary').click();
  const columns = question.locator('.ort-comparison > div > div');
  await expect(columns.nth(0).locator('.katex')).toBeVisible();
  await expect(columns.nth(1).locator('.katex')).toBeVisible();
  await expect(columns.nth(1).locator('annotation')).toHaveText('0{,}6');
  await expect(question.locator('.solution-step')).toHaveCount(1);
  await expect(question).toContainText('Дробь означает деление');
  const equation = question.locator('.animated-equation').first();
  await equation.getByRole('button', { name: 'Повторить вычисление' }).click();
  await expect(equation).toHaveAttribute('data-ready', 'true');
  expect(await equation.locator('.equation-beat').count()).toBeGreaterThan(1);
  expect(
    await equation
      .locator('.equation-beat')
      .last()
      .evaluate((element) => getComputedStyle(element).animationDelay),
  ).not.toBe('0s');
  await expect(
    page.getByRole('button', { name: 'Показать сразу' }),
  ).toHaveCount(0);
  await expect(question.locator('.explanation-text').first()).toHaveAttribute(
    'data-ready',
    'true',
  );
  await expect(equation.locator('.equation-beat').last()).toHaveCSS(
    'opacity',
    '1',
  );
  await question.getByRole('button', { name: 'Следующий шаг' }).click();
  await expect(question.locator('.solution-step')).toHaveCount(2);
  await expect(question).toContainText(
    'Нули справа после запятой не меняют число',
  );
  await question.getByRole('button', { name: 'Показать всё решение' }).click();
  await expect(question.locator('.solution-step')).toHaveCount(3);
  await expect(
    question.getByRole('button', { name: 'Все шаги открыты' }),
  ).toBeDisabled();
  await question.getByRole('button', { name: 'Сначала', exact: true }).click();
  await expect(question.locator('.solution-step')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await question.getByRole('button', { name: 'Следующий шаг' }).click();
  expect(
    await question
      .locator('.solution-step')
      .last()
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe('none');
  await expect(question.locator('.equation-beat').last()).toHaveCSS(
    'animation-name',
    'none',
  );
  await expect(question.locator('.math-error')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('report offer restores focus, reduced motion shows the result immediately, and narrow screens do not overflow', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ort/report-demo');
  await expect(page.locator('.report-score-card strong')).toContainText(
    '124 балла',
  );
  const trigger = page.getByRole('button', { name: 'Подключить подписку' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Нет времени' }).click();
  await expect(page.locator('.report-metric-time')).toHaveText('Нет данных');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test('contextual preview unlocks the same cards and protects hidden controls', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ort/report-demo');
  const card = page.locator('#report-premium-skills');
  await expect(page.locator('.report-premium-card')).toHaveCount(3);
  await expect(card.locator('.report-gate-content')).toHaveAttribute(
    'inert',
    '',
  );
  await expect(page.locator('#report-premium-time')).toContainText(
    'В этой попытке время по заданиям не записано',
  );
  const score = await page
    .locator('.report-score-card')
    .getAttribute('aria-label');
  await card
    .getByRole('button', { name: 'Открыть с подпиской', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    'Узнай, какие темы разобрать первыми',
  );
  await page.getByRole('button', { name: 'Посмотреть демо Premium' }).click();
  await expect(card).toBeFocused();
  await expect(card.locator('.report-gate-content')).not.toHaveAttribute(
    'inert',
    '',
  );
  await expect(page.locator('.report-gate-offer')).toHaveCount(0);
  await expect(page.locator('.report-score-card')).toHaveAttribute(
    'aria-label',
    score ?? '',
  );
  await expect(
    page.getByRole('combobox', { name: 'Сортировка навыков' }),
  ).toHaveCount(0);
  await expect(card.locator('.report-skill-row').first()).toBeEnabled();
  await expect(
    page.getByRole('heading', { name: 'Разбор твоих ошибок' }),
  ).toHaveCount(0);
  await expect(page.locator('#report-ai')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('free reviews stay within eight curated questions and unlock in context', async ({
  page,
}) => {
  await page.goto('/ort/report-demo');
  const review = page.locator('#report-review');
  await expect(review.locator('.report-question')).toHaveCount(8);
  await expect(review.locator('.report-pagination')).toHaveCount(0);
  await review.getByRole('combobox', { name: 'Раздел' }).click();
  await page
    .getByRole('option', { name: seed.sections[4]?.title ?? '' })
    .click();
  await expect(review.locator('.report-question')).toHaveCount(1);
  await expect(review.locator('.report-review-gate-row')).toHaveCount(3);
  await expect(review.locator('.report-review-gate-preview')).toHaveAttribute(
    'inert',
    '',
  );
  await expect(review.locator('.report-count')).toHaveCount(0);
  const unlock = review.getByRole('button', { name: 'Открыть все разборы' });
  await unlock.click();
  await page.keyboard.press('Escape');
  await expect(unlock).toBeFocused();
  await unlock.click();
  await page.getByRole('button', { name: 'Посмотреть демо Premium' }).click();
  await expect(review).toBeFocused();
  await expect(review.locator('.report-question')).toHaveCount(10);
  await expect(review.locator('.report-question')).toHaveCount(10);
  await review.getByRole('combobox', { name: 'Раздел' }).click();
  await page.getByRole('option', { name: 'Все разделы' }).click();
  await expect(review.locator('.report-review-gate')).toHaveCount(0);
});

test('Premium algebra example reveals the cube identity, checks reasoning and restores progress', async ({
  page,
}) => {
  await page.goto('/ort/report-demo');
  await expect(
    page.getByRole('heading', { name: 'Возможности ИИ в подготовке' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Premium', exact: true }).click();
  await page.locator('.report-question summary').first().click();
  await page
    .locator('.report-question')
    .first()
    .getByRole('button', { name: 'Разобрать с ИИ' })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).not.toContainText(
    'Сейчас показаны подготовленные примеры',
  );
  await expect(dialog).not.toContainText('Учебная доска · шаг');
  await expect(dialog.getByRole('textbox')).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: 'Чтение' })).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('.ai-algebra-line .katex')).toHaveCount(1);
  await expect(dialog.locator('.ai-algebra-line .mfrac')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('.ai-algebra-line .katex')).toHaveCount(2);
  await expect(dialog.locator('.ai-algebra-line .math-error')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('.ai-algebra-line .katex')).toHaveCount(3);
  await expect(dialog.getByRole('button', { name: 'Дальше' })).toBeDisabled();
  await dialog.getByRole('button', { name: '3', exact: true }).click();
  await expect(dialog).toContainText('Подставь известную сумму');
  await expect(dialog.getByRole('button', { name: 'Дальше' })).toBeDisabled();
  await dialog.getByRole('button', { name: '9', exact: true }).click();
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('.ai-algebra-line .katex')).toHaveCount(4);
  await dialog.getByRole('button', { name: 'Повторить анимацию' }).click();
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('.ai-algebra-line .katex')).toHaveCount(5);
  await dialog.getByRole('button', { name: '64', exact: true }).click();
  await expect(dialog).toContainText('Вычти смешанные слагаемые');
  await dialog.getByRole('button', { name: '52', exact: true }).click();
  await expect(dialog).toContainText('Продолжим с другими заданиями?');
  await dialog.getByRole('button', { name: 'Вернуться к результатам' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Premium', exact: true }).click();
  await page.locator('.report-question summary').first().click();
  await page
    .locator('.report-question')
    .first()
    .getByRole('button', { name: 'Разобрать с ИИ' })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    'Продолжим с другими заданиями?',
  );
  await expect(page.locator('.report-score-card')).toHaveAttribute(
    'aria-label',
    /124 балла/,
  );
});

test('questions require subscription and premium preview can ask about reading', async ({
  page,
}) => {
  await page.goto('/ort/report-demo');
  const question = page.locator('.report-question').first();
  await question.locator('summary').click();
  await page
    .locator('.report-question')
    .first()
    .getByRole('button', { name: 'Разобрать с ИИ' })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('ИИ-помощник доступен с подпиской');
  await expect(
    dialog.getByRole('link', { name: 'Оформить подписку' }),
  ).toHaveAttribute('href', 'https://www.mental.kg/ru#pricing');
  await dialog.getByRole('button', { name: 'Закрыть' }).click();
  await page.getByRole('button', { name: 'Premium', exact: true }).click();
  await question.locator('summary').click();
  await page
    .locator('.report-question')
    .first()
    .getByRole('button', { name: 'Разобрать с ИИ' })
    .click();
  await dialog.getByRole('button', { name: 'Чтение', exact: true }).click();
  await dialog
    .getByRole('textbox', { name: 'Что осталось непонятным?' })
    .fill('Почему не вариант В?');
  await dialog.getByRole('button', { name: 'Спросить' }).click();
  await expect(dialog).toContainText('В тексте ничего не сказано');
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('mark[data-active="true"]')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await expect(dialog.locator('mark[data-active="true"]')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Дальше' }).click();
  await dialog
    .getByRole('button', { name: 'Чтобы все записавшиеся могли прийти' })
    .click();
  await expect(dialog).toContainText('Продолжим с другими заданиями?');
});

test('AI review requires subscription; premium preview labels the separate example', async ({
  page,
}) => {
  await page.goto('/ort/report-demo');
  const question = page.locator('.report-question').first();
  await question.locator('summary').click();
  const trigger = question.getByRole('button', { name: 'Разобрать с ИИ' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toContainText(
    'ИИ-помощник доступен с подпиской',
  );
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть' })
    .click();
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Premium', exact: true }).click();
  await question.locator('summary').click();
  await trigger.click();
  await expect(page.getByRole('dialog')).toContainText(
    'отдельный авторский пример',
  );
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть' })
    .click();
  await expect(trigger).toBeFocused();
});
