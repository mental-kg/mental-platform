import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MathExplanation } from './math-explanation';

const content = {
  title: 'Пример',
  introduction: 'Условие',
  steps: [{ text: 'Сложим', formula: '2+3=5' }],
};
describe('MathExplanation boundaries', () => {
  it('never offers help in an exam or with no steps', () => {
    const { rerender } = render(<MathExplanation {...content} mode="exam" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<MathExplanation {...content} steps={[]} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('opens on mount in theory mode', () => {
    render(<MathExplanation {...content} mode="theory" />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  });
});
