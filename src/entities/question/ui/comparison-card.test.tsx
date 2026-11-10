import { render, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ComparisonCard } from './comparison-card';
import {
  comparisonOptions,
  type ComparisonQuestion,
} from '../model/comparison';
const question: ComparisonQuestion = {
  id: 'example',
  order: 1,
  type: 'quantity_comparison',
  topic: 'geometry',
  difficulty: 'medium',
  context: { format: 'plain', value: 'Катеты 9 и 12' },
  columnA: { format: 'latex', value: '\\sqrt{81}' },
  columnB: { format: 'plain', value: '12' },
  diagram: { type: 'right_triangle', legs: [9, 12], showHypotenuse: 'c' },
};
it('renders conditions, equal columns, accessible math and a labelled diagram', async () => {
  const { container } = render(<ComparisonCard question={question} />);
  expect(screen.getByText('Катеты 9 и 12')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Колонка А' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Колонка Б' })).toBeVisible();
  await waitFor(() => {
    expect(container.querySelector('math')).not.toBeNull();
  });
  expect(screen.getByRole('img')).toHaveAccessibleName(/катеты 9 и 12/);
});
it('keeps the fixed A/B/C/D meanings in order', () => {
  expect(comparisonOptions.map((o) => [o.id, o.letter])).toEqual([
    ['A', 'А'],
    ['B', 'Б'],
    ['C', 'В'],
    ['D', 'Г'],
  ]);
  expect(comparisonOptions[3].text).toBe(
    'Недостаточно информации для сравнения',
  );
});
