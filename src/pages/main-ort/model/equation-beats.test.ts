import { describe, expect, it } from 'vitest';
import { renderMath } from '@/shared/lib/math';
import { mathSolutions } from '../data/math-solutions';
import { equationBeats } from './equation-beats';

describe('equation animation beats', () => {
  it('keeps fractions and nested text whole while separating calculations', () => {
    expect(equationBeats('\\frac{5}{8}=\\frac{625}{1000}=0{,}625')).toEqual([
      '\\frac{5}{8}',
      '=\\frac{625}{1000}',
      '=0{,}625',
    ]);
    expect(equationBeats('\\text{a=b}=2')).toEqual(['\\text{a=b}', '=2']);
    expect(equationBeats('\\left(x=2\\right)')).toEqual(['\\left(x=2\\right)']);
  });
  it('preserves every bank equation and renders every independently animated part', () => {
    for (const steps of Object.values(mathSolutions)) {
      for (const [, , formula] of steps) {
        if (!formula) continue;
        const beats = equationBeats(formula);
        expect(beats.join('')).toBe(formula);
        expect(beats.length).toBeLessThanOrEqual(7);
        for (const beat of beats)
          expect(renderMath(`\\displaystyle{}${beat}`), beat).not.toBeNull();
      }
    }
  });
});
