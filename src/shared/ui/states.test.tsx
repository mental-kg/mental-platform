import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoadingState, ErrorState } from './states';
it('announces loading', () => {
  render(<LoadingState />);
  expect(screen.getByRole('status')).toHaveTextContent('Загружаем');
});
it('provides a safe retry for failures', async () => {
  const retry = vi.fn();
  render(<ErrorState error="Нет соединения" onRetry={retry} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Нет соединения');
  await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(retry).toHaveBeenCalledOnce();
});
