import { expect, it } from 'vitest';
import { safeReturnTo } from './redirect';

it.each([
  'https://evil.example',
  '//evil.example',
  '/\\evil.example',
  '/login',
  '/unknown',
  '/%2f%2fevil.example',
  null,
  ['/progress'],
])('rejects unsafe return address %s', (value) => {
  expect(safeReturnTo(value)).toBe('/');
});
it('preserves the chosen protected lesson and its query', () => {
  expect(safeReturnTo('/assignments?item=math-lesson-2')).toBe(
    '/assignments?item=math-lesson-2',
  );
});
it.each(['/premium', '/settings', '/saved'])(
  'allows return to %s after entering an account',
  (path) => {
    expect(safeReturnTo(path)).toBe(path);
  },
);
it('keeps the payment order through sign in', () => {
  const path = '/premium?order=0b6f1f0e-6a43-4d4e-9d0b-3c2f8a1e7d55';
  expect(safeReturnTo(path)).toBe(path);
});
