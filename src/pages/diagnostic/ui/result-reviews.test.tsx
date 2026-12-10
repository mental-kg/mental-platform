import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { diagnosticApi, reviewsSchema } from '@/entities/diagnostic';
import { ResultReviews } from './result-reviews';

describe('ResultReviews', () => {
  it('shows comparison columns and the reading passage of a task', async () => {
    vi.spyOn(diagnosticApi, 'reviews').mockResolvedValue(
      reviewsSchema.parse({
        page: 1,
        total_pages: 1,
        locked_count: 0,
        items: [
          {
            question: {
              id: 'q1',
              type: 'quantitative_comparison',
              stem: 'Сравните величины в колонках А и Б.',
              column_a: '30',
              column_b: 'Меньшая часть',
              options: [
                { id: 'А', text: 'А больше' },
                { id: 'Б', text: 'Б больше' },
              ],
            },
            passage: {
              id: 'p1',
              title: 'О реках',
              paragraphs: ['Реки текут в моря.'],
            },
            outcome: 'skipped',
            correct_option_id: 'А',
            explanation: '',
          },
        ],
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ResultReviews attemptId="a1" signedIn={false} />
      </QueryClientProvider>,
    );

    const reviews = screen.getByText('Разбор ответов').closest('details');
    if (!reviews) throw new Error('no details');
    reviews.open = true;
    fireEvent(reviews, new Event('toggle'));

    expect(await screen.findByText('Колонка А')).toBeInTheDocument();
    expect(screen.getByText('Меньшая часть')).toBeInTheDocument();
    expect(screen.getByText('Реки текут в моря.')).toBeInTheDocument();
  });
});
