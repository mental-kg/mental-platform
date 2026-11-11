import { render, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { MathText } from './math-text';

it('typesets fractions and percentage arithmetic while preserving Russian prose', async () => {
  const { container } = render(
    <MathText text="Четверть — это 1/4. Считаем: 100% ÷ 4 = 25%." />,
  );
  await waitFor(() => {
    expect(container.querySelectorAll('math')).toHaveLength(2);
  });
  expect(container.querySelector('mfrac')).not.toBeNull();
  expect(
    [...container.querySelectorAll('annotation')].map(
      (node) => node.textContent,
    ),
  ).toEqual(['\\frac{1}{4}', '100\\% \\div  4 = 25\\%']);
  expect(container.textContent).toContain('Четверть — это ');
  expect(container.textContent).toContain('. Считаем: ');
});

it('keeps prose and markup-like text inert', () => {
  const value = '<img src=x onerror=alert()> Главная мысль текста';
  const { container } = render(<MathText text={value} />);
  expect(container.textContent).toBe(value);
  expect(container.querySelector('img, script, .math-expression')).toBeNull();
});

it('renders typographic fraction characters as accessible fractions', async () => {
  const { container } = render(<MathText text="¼ целого и ½ целого" />);
  await waitFor(() => {
    expect(container.querySelectorAll('mfrac')).toHaveLength(2);
  });
});
