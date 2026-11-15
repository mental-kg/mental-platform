import { expect, it } from 'vitest';
import { compileGraphExpression } from './graph-expression';
it('respects precedence, unary minus, right associative powers and safe functions', () => {
  expect(compileGraphExpression('x^2 - 2*x + 1')(3)).toBe(4);
  expect(compileGraphExpression('-x^2')(3)).toBe(-9);
  expect(compileGraphExpression('2^3^2')(0)).toBe(512);
  expect(compileGraphExpression('sqrt(abs(x)) + sin(pi/2)')(-4)).toBe(3);
  expect(compileGraphExpression('1e2 + .5')(0)).toBe(100.5);
  expect(compileGraphExpression('1/x')(0)).toBeNaN();
});
it('rejects code, globals, implicit multiplication, invalid and excessively deep input', () => {
  for (const value of [
    'globalThis.alert(1)',
    'constructor(1)',
    'x=2',
    '2x',
    'Math.sin(x)',
    'x;fetch(1)',
    'sqrt(',
    '',
    '('.repeat(40) + 'x' + ')'.repeat(40),
    '-'.repeat(40) + '1',
  ])
    expect(() => compileGraphExpression(value)).toThrow();
});
