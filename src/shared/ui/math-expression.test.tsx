import { render, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { MathExpression } from './math-expression';
it('fails safely on invalid math and never renders untrusted links or images', async () => {
  const { container, rerender } = render(
    <MathExpression format="latex" value={'\\unknowncommand{a}'} />,
  );
  expect(await screen.findByText(/Не удалось отобразить/)).toBeVisible();
  rerender(
    <MathExpression
      format="latex"
      value={'\\href{javascript:alert(1)}{click}'}
    />,
  );
  expect(container.querySelector('a, img, script')).toBeNull();
  rerender(
    <MathExpression format="plain" value={'<img src=x onerror=alert(1)>'} />,
  );
  expect(container.querySelector('img')).toBeNull();
});

it('renders accessible display math and updates without remounting for unrelated renders', async () => {
  const { container, rerender } = render(
    <MathExpression format="latex" value={'\\frac{1}{2}'} displayMode />,
  );
  await waitFor(() => {
    expect(container.querySelector('math')).not.toBeNull();
  });
  expect(container.querySelector('math')?.getAttribute('display')).toBe(
    'block',
  );
  const formula = container.querySelector('.math-expression');
  rerender(
    <MathExpression format="latex" value={'\\frac{1}{2}'} displayMode />,
  );
  expect(container.querySelector('.math-expression')).toBe(formula);
  rerender(<MathExpression format="latex" value={'\\sqrt{9}'} displayMode />);
  expect(container.querySelector('.math-expression')).not.toBe(formula);
  expect(container.querySelector('msqrt')).not.toBeNull();
});
