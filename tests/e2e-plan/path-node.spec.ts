import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures/platform-test';
import {
  installLearnReads,
  learningPath,
  learningReads,
  learningUnit,
  learnFixtureQuestion,
  respondWithLearnReads,
  testLearnSession,
} from '../fixtures/learning-path';

test.slow();

test('the colored unit card keeps its text white and its action white through hover and press', async ({
  page,
  isMobile,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/path?subject=math');
  const node = page.locator('[data-learn-node="math-u01"] .pn-node');
  if (isMobile) await node.tap();
  else await node.click();
  const card = page.getByRole('dialog', { name: 'Свойства чисел' });
  const action = card.getByRole('button', { name: 'Продолжить' });
  const white = 'rgb(255, 255, 255)';
  await expect(card).not.toHaveCSS('background-color', white);
  await expect(card.getByRole('heading')).toHaveCSS('color', white);
  await expect(card.locator('.pn-pop__label')).toHaveCSS('color', white);
  await expect(card.locator('.pn-pop__sub')).toHaveCSS('color', white);
  await expect(action).toHaveCSS('background-color', white);
  await expect(action).not.toHaveCSS('color', white);
  const ink = await action.evaluate((el) => getComputedStyle(el).color);
  await action.hover();
  expect(await action.evaluate((el) => el.matches(':hover'))).toBe(true);
  await expect(action).toHaveCSS('background-color', white);
  await expect(action).toHaveCSS('color', ink);
  await expect(action).toHaveCSS('filter', /^(none|brightness\(1\))$/);
  await page.screenshot({
    path: info.outputPath('unit-hover.png'),
    animations: 'disabled',
    scale: 'css',
  });
  await page.mouse.down();
  expect(await action.evaluate((el) => el.matches(':active'))).toBe(true);
  await expect(action).toHaveCSS('background-color', white);
  await expect(action).toHaveCSS('color', ink);
  await expect(action).toHaveCSS('filter', /^(none|brightness\(1\))$/);
  await page.screenshot({
    path: info.outputPath('unit-pressed.png'),
    animations: 'disabled',
    scale: 'css',
  });
  await page.mouse.move(1, 1);
  await page.mouse.up();
});

test('map node geometry, popover focus, locked action and reduced motion', async ({
  page,
  isMobile,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reads = learningReads();
  const path = learningPath('math');
  const section = path.sections[0];
  if (!section) throw Error('Missing section');
  for (const [index, state] of (
    [
      'available',
      'entry',
      'mini_test',
      'fixing',
      'closed',
      'closed_by_test',
      'paused',
      'reopened',
      'needs_help',
    ] as const
  ).entries()) {
    section.units.push(
      learningUnit(
        'math',
        index + 6,
        state,
        'Учебная тема ' + String(index + 6),
      ),
    );
  }
  for (const status of ['test_available', 'rework', 'passed'] as const) {
    path.sections.push({
      ...section,
      slug: 'math-' + status,
      units: [],
      sectionTest: { ...section.sectionTest, status },
    });
  }
  reads['/learn/subjects/math/path'] = path;
  await installLearnReads(page, reads);
  await page.goto('/path?subject=math');
  const row = page.locator('[data-learn-node="math-u01"]'),
    node = row.locator('.pn-node');
  await expect(row.locator('.pn-seg')).toHaveCount(4, { timeout: 15_000 });
  await expect(row.locator('.pn-seg.is-done')).toHaveCount(2);
  await expect(node).toHaveCSS('width', isMobile ? '62px' : '70px');
  await expect(node).toHaveCSS('height', isMobile ? '51px' : '57px');
  await expect(row.locator('.pn-tip')).toHaveCSS('animation-name', 'none');
  await expect(
    page.locator('[data-state="closed_by_test"] .pn-badge'),
  ).toHaveText('тест');
  await expect(page.locator('[data-state="needs_help"] .pn-badge')).toHaveText(
    '?',
  );
  await expect(
    page.locator('[data-state="reopened"] [data-icon="redo"]'),
  ).toBeAttached();
  await expect(page.locator('.pn-node.is-test').first()).toHaveCSS(
    'width',
    isMobile ? '76px' : '84px',
  );
  await node.scrollIntoViewIfNeeded();
  await node.hover();
  await page.mouse.down();
  await expect(node).toHaveCSS(
    'transform',
    `matrix(1, 0, 0, 1, 0, ${isMobile ? '7' : '8'})`,
  );
  await page.mouse.up();
  const dialog = page.getByRole('dialog', { name: 'Свойства чисел' });
  await expect(
    dialog.getByRole('button', { name: 'Продолжить' }),
  ).toBeFocused();
  await expect(dialog).toHaveAttribute('aria-modal', 'false');
  await expect(dialog).toHaveCSS('animation-name', 'none');
  const position = await dialog.evaluate((el) => {
    const card = el.getBoundingClientRect(),
      face = el
        .closest('li')
        ?.querySelector('button.pn-node')
        ?.getBoundingClientRect();
    if (!face) throw Error('Missing node');
    return {
      left: card.left,
      right: innerWidth - card.right,
      error: Math.abs(
        card.left +
          parseFloat(getComputedStyle(el).getPropertyValue('--arrow-x')) -
          face.left -
          face.width / 2,
      ),
    };
  });
  expect(position.left).toBeGreaterThanOrEqual(15);
  expect(position.right).toBeGreaterThanOrEqual(15);
  expect(position.error).toBeLessThan(1);
  const hit = await dialog.evaluate((el) => {
    const row = el.closest('.pn-row'),
      scene = row?.querySelector('.pi_u01')?.getBoundingClientRect(),
      face = row?.querySelector('.pn-node')?.getBoundingClientRect(),
      card = el.getBoundingClientRect();
    if (!scene || !face) throw Error('Node or scene missing');
    const left = Math.max(card.left, scene.left),
      right = Math.min(card.right, scene.right),
      top = Math.max(card.top, scene.top),
      bottom = Math.min(card.bottom, scene.bottom);
    return {
      disjoint: face.right <= scene.left || face.left >= scene.right,
      cardOnTop:
        left >= right ||
        top >= bottom ||
        el.contains(
          document.elementFromPoint((left + right) / 2, (top + bottom) / 2),
        ),
    };
  });
  expect(hit).toEqual({ disjoint: true, cardOnTop: true });
  expect(
    (await new AxeBuilder({ page }).include('.pn-pop').analyze()).violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath('node-open.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(node).toBeFocused();
  await page.screenshot({ path: info.outputPath('node-path.png') });
  const locked = page.locator('[data-learn-node="math-u02"] .pn-node');
  await locked.click();
  const gray = page.getByRole('dialog', { name: 'Обыкновенные дроби' });
  await expect(gray.getByRole('button', { name: 'Закрыто' })).toBeDisabled();
  await expect(gray).toHaveCSS('background-color', 'rgb(247, 247, 247)');
  await page.screenshot({ path: info.outputPath('node-locked.png') });
  await locked.click();
  await expect(gray).toHaveCount(0);

  for (const state of [
    'locked',
    'paused',
    'available',
    'entry',
    'learning',
    'mini_test',
    'fixing',
    'closed',
    'closed_by_test',
    'reopened',
    'needs_help',
    'open',
    'test_available',
    'rework',
    'passed',
  ]) {
    const stateNode = page
      .locator('.pn-row[data-state="' + state + '"] .pn-node')
      .first();
    await expect(stateNode).toBeVisible();
    const clip = await stateNode.evaluate((el) => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const b = el.getBoundingClientRect();
      return {
        x: Math.floor(b.left + b.width / 2 - 66),
        y: Math.floor(b.top - 14),
        width: 132,
        height: 99,
      };
    });
    await page.screenshot({
      clip,
      path: info.outputPath('state-' + state + '.png'),
      scale: 'css',
    });
  }
  await node.scrollIntoViewIfNeeded();
  // Sample the actual CSS animation at the same offsets as the supplied strip.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await node.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeAttached();
  await dialog.evaluate((el) => {
    for (const animation of el.getAnimations())
      if (
        animation instanceof CSSAnimation &&
        animation.animationName === 'pn-pop-in'
      )
        animation.pause();
  });
  const clip = await row.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const card = el.querySelector('.pn-pop');
    const panel = card?.getBoundingClientRect();
    return {
      x: Math.max(0, Math.floor(b.left)),
      y: Math.max(0, Math.floor(b.y - 10)),
      width: Math.min(
        Math.floor(b.width),
        innerWidth - Math.max(0, Math.floor(b.left)),
      ),
      height: Math.min(
        Math.ceil((panel?.bottom ?? b.bottom) - b.top + 24),
        innerHeight - Math.max(0, Math.floor(b.y - 10)),
      ),
    };
  });
  for (const ms of [0, 40, 80, 120, 160, 200]) {
    await dialog.evaluate((el, time) => {
      for (const animation of el.getAnimations())
        if (
          animation instanceof CSSAnimation &&
          animation.animationName === 'pn-pop-in'
        )
          animation.currentTime = time;
    }, ms);
    await page.screenshot({
      path: info.outputPath('popover-' + String(ms) + '.png'),
      clip,
    });
  }
});

test('a confirmed finish unlocks the successor once and respects reduced motion', async ({
  page,
}, info) => {
  const reduced = info.project.name === 'plan-mobile';
  await page.emulateMedia({
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  let closed = false;
  const snapshot = testLearnSession({
    kind: 'mini_test',
    questions: [learnFixtureQuestion('last', 'Число 8 чётное?')],
  });
  await page.route('**/auth-api/learn/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/next') || path.endsWith('/sessions/' + snapshot.id))
      return route.fulfill({ json: snapshot });
    if (path.endsWith('/answers'))
      return route.fulfill({
        json: {
          itemId: 'last',
          sequence: 1,
          isCorrect: null,
          feedback: null,
          similar: null,
        },
      });
    if (path.endsWith('/finish')) {
      closed = true;
      return route.fulfill({
        json: {
          id: snapshot.id,
          kind: 'mini_test',
          correct: 1,
          total: 1,
          passed: true,
          unitClosed: true,
          unitState: 'closed',
          unlockedUnits: ['math-u02'],
        },
      });
    }
    return respondWithLearnReads(
      route,
      learningReads(undefined, undefined, {
        mathState: closed ? 'closed' : 'mini_test',
        step: closed ? null : 'mini_test',
      }),
    );
  });
  await page.goto('/path?subject=math');
  await page.locator('.learn-unit-banner').getByRole('button').first().click();
  await page.getByRole('radio', { name: /Чётное/ }).check();
  await page
    .getByRole('button', { name: 'Проверить ответ', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: /^(Завершить занятие|Продолжить|Следующий вопрос)$/,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Юнит закрыт!' }),
  ).toBeVisible();
  await page.clock.install();
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);
  await page
    .getByRole('link', { name: 'К пути', exact: true })
    .last()
    .evaluate((el) => {
      (el as HTMLAnchorElement).click();
    });
  await expect(page.locator('[data-learn-node="math-u02"]')).toBeAttached();
  const current = page.locator('[data-learn-node="math-u01"]'),
    next = page.locator('[data-learn-node="math-u02"]');
  await page.clock.runFor(40);
  if (!reduced) {
    await expect(current).toHaveAttribute('data-phase', 'fill');
    await expect(current.locator('.is-filling')).toHaveCount(1);
    for (const [delta, phase, label] of [
      [210, 'fill', 250],
      [320, 'check', 570],
      [450, 'unlock', 1020],
      [600, 'reveal', 1620],
      [340, 'reveal', 1960],
    ] as const) {
      await page.clock.runFor(delta);
      await expect(next).toHaveAttribute('data-phase', phase);
      const active = phase === 'fill' || phase === 'check' ? current : next;
      const crop = await active.evaluate((el) => {
        const b = el.getBoundingClientRect();
        const x = Math.max(0, Math.floor(b.left)),
          y = Math.min(innerHeight - 181, Math.max(0, Math.floor(b.top - 70)));
        return {
          x,
          y,
          width: Math.min(innerWidth - x, Math.floor(b.width)),
          height: 180,
        };
      });
      await page.screenshot({
        path: info.outputPath('unlock-' + String(label) + '.png'),
        clip: crop,
      });
    }
    await page.clock.runFor(400);
  }
  await expect(next).not.toHaveAttribute('data-phase', /.+/);
  await expect(next.locator('[data-icon="star"]')).toBeAttached();
  await expect(next.locator('.pn-tip')).toHaveText('Начать');
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('mental.path.unlock.v1.math-u01'),
    ),
  ).toBe('1');
  await page.clock.resume();
  await page.reload();
  await expect(next.locator('.pn-tip')).toBeVisible();
  await expect(page.locator('[data-phase]')).toHaveCount(0);
});
