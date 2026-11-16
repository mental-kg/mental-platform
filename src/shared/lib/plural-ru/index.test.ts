import { expect, it } from 'vitest';
import { pluralRu } from './index';

it.each([
  [1, 'день'],
  [2, 'дня'],
  [5, 'дней'],
  [11, 'дней'],
  [21, 'день'],
  [22, 'дня'],
])('declines %d correctly', (count, word) => {
  expect(pluralRu(count, ['день', 'дня', 'дней'])).toBe(word);
});
