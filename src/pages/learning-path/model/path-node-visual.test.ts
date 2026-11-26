import { it, expect } from 'vitest';
import { nodeVisual, popoverPosition } from './path-node-visual';
import { pathInk } from './path-ink';

it('distinguishes all published node states', () => {
  expect(
    Object.entries(nodeVisual).map(([state, visual]) => [
      state,
      visual.icon,
      visual.badge,
      visual.action,
    ]),
  ).toEqual([
    ['locked', 'lock', null, 'Закрыто'],
    ['paused', 'lock', null, 'Закрыто'],
    ['available', 'star', null, 'Начать'],
    ['entry', 'star', null, 'Продолжить'],
    ['learning', 'star', null, 'Продолжить'],
    ['mini_test', 'star', null, 'Продолжить'],
    ['fixing', 'star', null, 'Продолжить'],
    ['closed', 'check', null, 'Повторить'],
    ['closed_by_test', 'check', 'тест', 'Повторить'],
    ['reopened', 'redo', null, 'Доработать'],
    ['needs_help', 'star', '?', 'Попробовать снова'],
  ]);
});
it('centres the card on its column while pointing at the shifted node and reserving viewport margins', () => {
  expect(popoverPosition(252, 620, 1280, 492, 320)).toEqual({
    left: 150,
    arrow: 90,
  });
  expect(popoverPosition(0, 320, 320, 290, 288)).toEqual({
    left: 16,
    arrow: 264,
  });
  expect(popoverPosition(-20, 290, 320, 0, 288)).toEqual({
    left: 36,
    arrow: 24,
  });
});
it.each([
  // Program colours, then the neutral boundary cases for a 4.5:1 ratio.
  ['#0593C6', '#04709A', '#037FAC', '#04709A'],
  ['#7F5AF0', '#5B3CC4', '#7F5AF0', '#7F5AF0'],
  ['#F5B800', '#C98F00', '#977000', '#071E33'],
  ['#767676', '#000000', '#767676', '#767676'],
  ['#777777', '#555555', '#767676', '#555555'],
  ['#FFFFFF', '#EEEEEE', '#767676', '#071E33'],
])(
  'gives white text a readable background and keeps a coloured action for %s',
  (main, shadow, background, onWhite) => {
    expect(pathInk({ name: 'unit', main, shadow, on: '#FFFFFF' })).toEqual({
      background,
      onWhite,
    });
  },
);

it('keeps white captions legible for every programme hue', () => {
  for (const main of [
    '#0593C6',
    '#7F5AF0',
    '#D83995',
    '#0E9384',
    '#F0603E',
    '#2E9E50',
    '#4F5BD5',
    '#E8710A',
    '#F5B800',
  ]) {
    const { background } = pathInk({
      name: 'unit',
      main,
      shadow: '#000000',
      on: '#FFFFFF',
    });
    const luminance = [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const s = parseInt(background.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return (
        sum + weight * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
    expect(1.05 / (luminance + 0.05)).toBeGreaterThanOrEqual(4.5);
  }
});
