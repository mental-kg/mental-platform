import { describe, expect, it } from 'vitest';
import { errorPath } from './error-path';

describe('error request paths', () => {
  it.each([
    'a1b2c3d4-1234-1234-1234-123456789abc',
    '1234',
    'abcdef1234567890',
    'opaque_ID-123',
    'OpaqueIdentifier',
    'readable-slug',
    'opaqueidentifier',
    'private%40example.com',
    'a'.repeat(40),
  ])('masks identifier %s', (id) => {
    expect(errorPath(`/practice/attempts/${id}/answers?token=secret#x`)).toBe(
      '/practice/attempts/:id/answers',
    );
  });
  it('keeps route words and short numbers', () => {
    expect(errorPath('/study-plan/12/check?phone=secret')).toBe(
      '/study-plan/12/check',
    );
  });
});
