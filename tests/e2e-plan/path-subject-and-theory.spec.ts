import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures/platform-test';
import {
  installLearnReads,
  learningPath,
  learningReads,
} from '../fixtures/learning-path';

test('the subject selector replaces the stats and clears the previous topic', async ({
  page,
}) => {
  await page.goto('/path?subject=math&unit=math-u01');
  await expect(
    page.getByRole('dialog', { name: 'Свойства чисел' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  const picker = page.getByRole('combobox', { name: 'Предмет' });
  await expect(picker).toHaveCount(1);
  await picker.click();
  await page.getByRole('option', { name: 'Грамматика', exact: true }).click();
  await expect(page).toHaveURL(/\/path\?subject=grammar$/);
  await expect(picker).toContainText('Грамматика');
  await expect(page.locator('.learn-unit-banner')).toContainText('Первый юнит');
  await expect(page.locator('.learn-path-tools')).not.toContainText(
    /очк|серия/i,
  );
  await page.reload();
  await expect(picker).toContainText('Грамматика');
});

test('the sticky banner follows the visible section and opens its own topic', async ({
  page,
  isMobile,
}, info) => {
  const path = learningPath('math');
  const first = path.sections[0];
  if (!first) throw new Error('Missing section');
  const next = {
    ...first,
    slug: 'math-s2',
    label: 'Секция 2',
    title: 'Геометрия',
    units: first.units.map((unit, i) => ({
      ...unit,
      slug: 'geometry-' + unit.slug,
      title: i === 0 ? 'Углы треугольника' : unit.title,
      color: first.sectionTest.color,
      state: 'locked' as const,
    })),
  };
  await installLearnReads(page, {
    ...learningReads(),
    '/learn/subjects/math/path': { ...path, sections: [first, next] },
  });
  await page.goto('/path?subject=math');
  const banner = page.locator('.learn-unit-banner');
  const white = 'rgb(255, 255, 255)';
  const heading = banner.getByRole('heading');
  const sectionLabel = banner.locator('.learn-unit-banner__heading p');
  const count = banner.getByText('тем пройдено');
  await expect(heading).toHaveText('Свойства чисел');
  await expect(heading).toHaveCSS('color', white);
  await expect(sectionLabel).toHaveCSS('color', white);
  await expect(count).toHaveCSS('color', white);
  const firstBackground = await banner.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  await expect(banner).not.toHaveCSS('background-color', white);
  await page
    .locator('[data-path-section="math-s2"] li')
    .nth(2)
    .evaluate((node) => {
      node.scrollIntoView({ block: 'center' });
    });
  await expect(banner).toBeInViewport();
  await expect(heading).toHaveText('Углы треугольника');
  await expect(sectionLabel).toContainText('Секция 2');
  await expect(heading).toHaveCSS('color', white);
  await expect(sectionLabel).toHaveCSS('color', white);
  await expect(count).toHaveCSS('color', white);
  await expect(banner).not.toHaveCSS('background-color', firstBackground);
  await expect(banner).not.toHaveCSS('background-color', white);
  await expect
    .poll(() => banner.evaluate((el) => el.getBoundingClientRect().top))
    .toBe(isMobile ? 12 : 24);
  await page.screenshot({
    path: info.outputPath('sticky-section.png'),
    animations: 'disabled',
    scale: 'css',
  });
  await banner.getByRole('button', { name: 'Открыть тему' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Углы треугольника' }),
  ).toBeVisible();
});

test('active theory pages use Practice navigation and keep reading separate from completion', async ({
  page,
}, info) => {
  const base = learningReads(undefined, undefined, {
    mathState: 'learning',
    step: 'theory',
  });
  await installLearnReads(page, {
    ...base,
    '/learn/units/math-u01/theory': {
      unitSlug: 'math-u01',
      blocks: [
        {
          kind: 'explain',
          text: 'Чётное число делится на два без остатка.',
          steps: [],
        },
        {
          kind: 'example',
          text: 'Проверим число 14.',
          steps: ['Разделим 14 на 2.', 'Остаток равен нулю.'],
        },
        {
          kind: 'summary',
          text: 'Последняя цифра помогает определить чётность.',
          steps: [],
        },
      ],
      examples: [],
      passages: [],
    },
  });
  const completions: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/theory/complete'))
      completions.push(request.method());
  });
  await page.goto('/path/units/math-u01/theory');
  const status = page.getByRole('progressbar', { name: 'Положение в теории' });
  await expect(status).toHaveAttribute('aria-valuenow', '33');
  await expect(
    page.getByText('Чётное число делится на два без остатка.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await page.getByRole('button', { name: 'Показать шаг' }).click();
  await expect(page.getByText('Разделим 14 на 2.')).toBeVisible();
  await expect(page.getByText('Остаток равен нулю.')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Продолжить' }),
  ).toBeInViewport();
  expect(
    (await new AxeBuilder({ page }).include('.theory-workspace').analyze())
      .violations,
  ).toEqual([]);
  await page.screenshot({
    path: info.outputPath('active-theory.png'),
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Назад' }).click();
  await expect(status).toHaveAttribute('aria-valuenow', '33');
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await expect(status).toHaveAttribute('aria-valuenow', '100');
  await expect(
    page.getByRole('button', { name: 'Понятно, дальше' }),
  ).toBeVisible();
  expect(completions).toEqual([]);
});

test('a section with all topics completed offers its available test in the banner', async ({
  page,
}) => {
  const path = learningPath('math');
  const sections = path.sections.map((section) => ({
    ...section,
    sectionTest: { ...section.sectionTest, status: 'test_available' as const },
    units: section.units.map((unit) => ({ ...unit, state: 'closed' as const })),
  }));
  await installLearnReads(page, {
    ...learningReads(),
    '/learn/subjects/math/path': { ...path, sections },
  });
  await page.goto('/path?subject=math');
  const banner = page.locator('.learn-unit-banner');
  await expect(banner.getByRole('heading')).toHaveText('Тест секции');
  await expect(
    banner.getByRole('button', { name: 'Начать тест' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Тест секции.*Можно начать/ }),
  ).toHaveAttribute('aria-current', 'step');
});

test('the first banner shows the active topic even when it belongs to a later section', async ({
  page,
}) => {
  const path = learningPath('math');
  const first = path.sections[0];
  if (!first) throw new Error('Missing section');
  const previous = {
    ...first,
    slug: 'math-previous',
    label: 'Пройденная секция',
    units: first.units.map((unit) => ({
      ...unit,
      slug: 'previous-' + unit.slug,
      state: 'closed' as const,
    })),
  };
  await installLearnReads(page, {
    ...learningReads(),
    '/learn/subjects/math/path': { ...path, sections: [previous, first] },
  });
  await page.goto('/path?subject=math');
  const banner = page.locator('.learn-unit-banner');
  await expect(banner).toContainText('Секция 1');
  await expect(
    banner.getByRole('button', { name: 'Продолжить занятие' }),
  ).toBeVisible();
  await page
    .locator('[data-path-section="math-previous"] li')
    .last()
    .evaluate((node) => {
      node.scrollIntoView({ block: 'center' });
    });
  await expect(banner).toContainText('Пройденная секция');
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await expect(banner).toContainText('Секция 1');
});
