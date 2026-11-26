import { render, waitFor } from '@testing-library/react';
import { beforeAll, expect, it } from 'vitest';
import { preloadMath } from './math-renderer';
import { MathText } from './math-text';

// These assertions exercise typesetting after the lazy renderer is available.
beforeAll(preloadMath);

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

it('renders explicit inline and multiline display LaTeX without splitting fractions', async () => {
  const { container } = render(
    <MathText
      text={String.raw`Считаем $\frac{1}{2}$ и \(x^2\).
$$\begin{aligned}x &= 2 \\ x^2 &= 4\end{aligned}$$
\[\sqrt{9}=3\]`}
    />,
  );
  await waitFor(() => {
    expect(container.querySelectorAll('math')).toHaveLength(4);
  });
  expect(container.querySelectorAll('.math-display')).toHaveLength(2);
  expect(container.querySelector('mfrac')).not.toBeNull();
  expect(container.querySelector('.math-error')).toBeNull();
  expect(container.textContent).toContain('Считаем');
});

it('keeps malformed LaTeX visible and never enables trusted HTML commands', async () => {
  const { container } = render(
    <MathText
      text={String.raw`$\unknowncommand{1}$ $\href{javascript:alert(1)}{click}$`}
    />,
  );
  await waitFor(() => {
    expect(container.querySelector('.math-error')).not.toBeNull();
  });
  expect(container.querySelector('a, script, img')).toBeNull();
});

it('keeps plain and explicitly delimited simple numbers in the interface font', () => {
  const { container } = render(
    <MathText text="1, 916, 15, 7; $130$ $61$ $8$ $−2,5$" />,
  );
  expect(container.querySelector('math')).toBeNull();
  expect(container.querySelectorAll('.num')).toHaveLength(8);
});
it('preserves escaped dollars and enlarges only fractions on request', async () => {
  const { container } = render(
    <MathText text={String.raw`Цена \$15. Доля $\frac{1}{2}$.`} bigFractions />,
  );
  await waitFor(() => {
    expect(container.querySelector('annotation')?.textContent).toBe(
      '\\dfrac{1}{2}',
    );
  });
  expect(container.textContent).toContain('Цена $15.');
});

it('keeps sentence punctuation attached to an inline formula', async () => {
  const { container } = render(<MathText text="Парабола $y=x^2$. Далее." />);
  await waitFor(() => {
    expect(container.querySelector('.math-token math')).not.toBeNull();
  });
  expect(
    container.querySelector('.math-token > span:last-child')?.textContent,
  ).toBe('.');
  expect(container.textContent).toContain('. Далее.');
});

it('typesets every plain power in an integer-statements question', async () => {
  const { container } = render(
    <MathText text="I. число a^2 - 1 делится на 6; II. число a^2 + a + 2 нечётно; III. a^2 > a." />,
  );
  await waitFor(() => {
    expect(container.querySelectorAll('msup')).toHaveLength(3);
  });
  expect(
    [...container.querySelectorAll('annotation')].map(
      (node) => node.textContent,
    ),
  ).toEqual(['a^{2}', 'a^{2}', 'a^{2}']);
});

it('supports numeric, variable and signed exponents in plain bank notation', async () => {
  const { container } = render(
    <MathText text="3x^12, 2^x, 2^(2x), (2/5)^(-2), 9^(1/2)." />,
  );
  await waitFor(() => {
    expect(container.querySelectorAll('msup')).toHaveLength(5);
  });
  expect(
    [...container.querySelectorAll('annotation')].map(
      (node) => node.textContent,
    ),
  ).toEqual(['3x^{12}', '2^{x}', '2^{2x}', '(2/5)^{-2}', '9^{1/2}']);
});

it('leaves carets in ordinary words, identifiers and unsupported tokens intact', () => {
  const text = 'текст^2, имяa^2, ID_2^3, код2^3, x^слово, x^1.5 и ^_^';
  const { container } = render(<MathText text={text} />);
  expect(container.textContent).toBe(text);
  expect(container.querySelector('.math-expression')).toBeNull();
});
