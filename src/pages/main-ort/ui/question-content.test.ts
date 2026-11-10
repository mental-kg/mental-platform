import { describe, expect, it } from 'vitest';
import exam from '../data/exam.json';
import { renderMath } from '@/shared/lib/math';
import { formatExplanationMath } from './question-content';
import { mathSolutions } from '../data/math-solutions';

describe('formatExplanationMath', () => {
  it('renders comparison examples from the local question bank as KaTeX', () => {
    expect(
      formatExplanationMath('При x=1/2: x²<x; при x=2: x²>x; при x=1 равны.')
        .filter((part) => part.math)
        .map((part) => part.value),
    ).toEqual(['x=1/2', 'x^{2}<x', 'x=2', 'x^{2}>x', 'x=1']);
  });

  it('converts roots, powers and multiplication without changing prose', () => {
    const parts = formatExplanationMath('По теореме Пифагора √(36+64)=10.');
    expect(parts.map((part) => part.value).join('')).toContain(
      '\\sqrt{36+64}=10',
    );
    expect(formatExplanationMath('Синонимы.')).toEqual([
      { value: 'Синонимы.', math: false },
    ]);
  });

  it('keeps every detected formula in the bank renderable', () => {
    for (const question of exam.questions) {
      for (const part of formatExplanationMath(question.explanation)) {
        if (part.math) expect(renderMath(part.value)).not.toBeNull();
      }
    }
  });
});

describe('authored mathematics solutions', () => {
  it('covers exactly the 60 mathematics questions with substantive steps', () => {
    const ids = exam.questions
      .filter((q) => q.sectionId.startsWith('math_'))
      .map((q) => q.id);
    expect(Object.keys(mathSolutions).sort()).toEqual(ids.sort());
    for (const id of ids) {
      const steps = mathSolutions[id];
      expect(steps?.length, id).toBeGreaterThanOrEqual(3);
      for (const [title, explanation, formula] of steps ?? []) {
        expect(title.trim(), id).not.toBe('');
        expect(explanation.trim(), id).not.toBe('');
        if (formula)
          expect(renderMath(formula, true), `${id}: ${formula}`).not.toBeNull();
      }
    }
  });
  it('explains decimal comparison and the counterexamples needed for an indeterminate comparison', () => {
    expect(
      mathSolutions['math_compare-01']?.map((step) => step.join(' ')).join(' '),
    ).toContain('0{,}625>0{,}600');
    const variable = mathSolutions['math_compare-04']
      ?.map((step) => step.join(' '))
      .join(' ');
    expect(variable).toContain('\\frac14<\\frac12');
    expect(variable).toContain('4>2');
    expect(variable).toContain('Ответ Г');
  });
});
