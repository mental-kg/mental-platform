import { afterEach, expect, it, vi } from 'vitest';
import katex from 'katex';
import { renderMath } from './math';

afterEach(() => {
  vi.restoreAllMocks();
});

it('reuses compiled markup, separates display mode, and evicts old entries', () => {
  const render = vi.spyOn(katex, 'renderToString');
  const value = '\\frac{734}{829}';
  const first = renderMath(value);
  expect(renderMath(value)).toBe(first);
  expect(render).toHaveBeenCalledTimes(1);
  expect(renderMath(value, true)).toContain('display="block"');
  expect(render).toHaveBeenCalledTimes(2);
  for (let i = 0; i < 128; i++) renderMath(`x+${String(i + 1000)}`);
  renderMath(value);
  expect(render).toHaveBeenCalledTimes(131);
});

it('isolates macros, bounds input and rejects malformed or excessive expansion', () => {
  expect(renderMath('\\gdef\\privateMacro{42}\\privateMacro')).not.toBeNull();
  expect(renderMath('\\privateMacro')).toBeNull();
  expect(renderMath('x'.repeat(2001))).toBeNull();
  expect(renderMath('\\def\\loop{\\loop}\\loop')).toBeNull();
  expect(renderMath('\\frac{1')).toBeNull();
});

it('keeps HTML and URLs untrusted, while retaining accessible MathML', () => {
  expect(renderMath('\\sqrt{25}')).toContain('<math');
  for (const value of [
    '\\href{javascript:alert(1)}{click}',
    '\\includegraphics{https://example.test/image}',
    '\\htmlStyle{color:red}{x}',
  ]) {
    expect(renderMath(value) ?? '').not.toMatch(
      /<(?:a|img|script)\b|style="color:red"/,
    );
  }
});
