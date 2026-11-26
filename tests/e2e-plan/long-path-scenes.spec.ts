import type { Locator } from '@playwright/test';
import { expect, test } from '../fixtures/platform-test';
import {
  installLearnReads,
  learningPath,
  learningReads,
  learningUnit,
} from '../fixtures/learning-path';

// Published topics in the curriculum. math-u18 is an unpublished gap between math-u17 and math-u19.
const sections = [
  {
    slug: 'math-s1',
    title: 'Числа и основы алгебры',
    units: [
      [1, 'Свойства чисел'],
      [2, 'Целые числа и алгебраические выражения'],
      [3, 'Обыкновенные дроби'],
      [4, 'Десятичные дроби'],
      [5, 'Линейные уравнения с одной переменной'],
      [6, 'Система линейных уравнений'],
      [7, 'Линейные неравенства. Методы сравнения'],
      [8, 'Задачи на числа и дроби'],
      [9, 'Отношение и пропорция'],
      [10, 'Проценты'],
    ],
  },
  {
    slug: 'math-s2',
    title: 'Алгебра и анализ данных',
    units: [
      [11, 'Модуль числа'],
      [12, 'Степень числа'],
      [13, 'Корень числа'],
      [14, 'Декартова система координат'],
      [15, 'Формулы сокращённого умножения'],
      [16, 'Функция'],
      [17, 'Последовательность'],
      [19, 'Комбинаторика'],
      [20, 'Статистика и вероятность'],
    ],
  },
  {
    slug: 'math-s3',
    title: 'Геометрия',
    units: [
      [21, 'Углы'],
      [22, 'Треугольники'],
      [23, 'Четырёхугольники'],
      [24, 'Окружность и круг'],
      [25, 'Многоугольники'],
      [26, 'Стереометрия'],
    ],
  },
] as const;

async function center(locator: Locator) {
  await locator.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
}

test('past, current and future sections keep their titles and animated characters while scrolling', async ({
  page,
}, info) => {
  const path = learningPath('math');
  const [base] = path.sections;
  if (!base) throw new Error('Missing math section');
  path.sections = sections.map((section, i) => {
    const checkpoint = 'pi_cp' + String(i + 1);
    return {
      ...base,
      slug: section.slug,
      label: 'Секция ' + String(i + 1),
      title: section.title,
      units: section.units.map(([number, title]) =>
        learningUnit(
          'math',
          number,
          i === 0
            ? 'closed'
            : number === 11
              ? 'learning'
              : number === 21
                ? 'available'
                : 'locked',
          title,
        ),
      ),
      sectionTest: {
        ...base.sectionTest,
        animationKey: checkpoint,
        characterAnimation: {
          ...base.sectionTest.characterAnimation,
          key: checkpoint,
        },
        status: i === 0 ? 'passed' : 'open',
      },
    };
  });
  path.subject = { ...path.subject, unitsTotal: 25, unitsClosed: 10 };
  const reads = learningReads();
  reads['/learn/subjects/math/path'] = path;
  for (const section of path.sections) {
    for (const unit of section.units) {
      reads['/learn/units/' + unit.slug] = {
        ...unit,
        subjectSlug: 'math',
        sectionSlug: section.slug,
        currentStep:
          unit.state === 'learning'
            ? 'practice'
            : unit.state === 'available'
              ? 'entry'
              : null,
        nextStep: null,
        prerequisites: [],
      };
    }
  }
  await installLearnReads(page, reads);
  const launched: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes('/learn/') && request.method() === 'POST')
      launched.push(url.pathname);
  });
  await page.goto('/path?subject=math');
  await expect(page.locator('[data-path-section]')).toHaveCount(3);
  await expect(
    page.locator('.learn-map-step[aria-current="step"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-learn-node="math-u11"] .pi_u11'),
  ).toBeAttached();
  for (const [index, section] of sections.entries()) {
    const region = page.locator('[data-path-section="' + section.slug + '"]');
    const heading = region.getByRole('heading', {
      name: 'Секция ' + String(index + 1) + ' · ' + section.title,
    });
    await center(heading);
    await expect(heading).toBeInViewport({ ratio: 1 });
    const rows = region.locator('[data-learn-node^="math-u"]');
    await expect(rows).toHaveCount(section.units.length);
    await center(rows.nth(Math.floor(section.units.length / 2)));
    await expect(page.locator('.learn-unit-banner')).toContainText(
      section.title,
    );
    await expect
      .poll(() =>
        rows.locator('.cs-scene--path').evaluateAll((scenes) =>
          scenes.some((scene) => {
            const svg = scene.querySelector('svg');
            if (!svg) return false;
            const box = svg.getBoundingClientRect();
            const bannerBottom =
              document
                .querySelector('.learn-unit-banner')
                ?.getBoundingClientRect().bottom ?? 0;
            return (
              box.width > 0 &&
              box.height > 0 &&
              box.top < innerHeight &&
              box.bottom > bannerBottom &&
              svg
                .getAnimations({ subtree: true })
                .some((animation) => animation.playState === 'running')
            );
          }),
        ),
      )
      .toBe(true);
    await page.screenshot({
      path: info.outputPath(section.slug + '.png'),
      scale: 'css',
      animations: 'allow',
    });
    const checkpoint = region.locator(
      '[data-learn-node="section:' + section.slug + '"]',
    );
    await center(checkpoint);
    const scene = checkpoint.locator('.pi_cp' + String(index + 1));
    await expect(scene).toBeInViewport();
    await expect
      .poll(() =>
        scene.evaluate((el) =>
          el
            .getAnimations({ subtree: true })
            .some((animation) => animation.playState === 'running'),
        ),
      )
      .toBe(true);
  }
  await expect(
    page.locator('[data-learn-node="math-u11"] .pi_u11'),
  ).toHaveClass(/\bpaused\b/);
  await page.locator('[data-learn-node="math-u24"] .pn-node').click();
  const locked = page.getByRole('dialog', { name: 'Окружность и круг' });
  await expect(locked.getByRole('button', { name: 'Закрыто' })).toBeDisabled();
  expect(launched).toEqual([]);
});
