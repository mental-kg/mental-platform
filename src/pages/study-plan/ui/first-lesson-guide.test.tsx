import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FirstLessonGuide } from './first-lesson-guide';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('greets with the account first name, settles to idle and exposes dismissal', () => {
  vi.useFakeTimers();
  const onDismiss = vi.fn();
  render(<FirstLessonGuide name="Айбек Асанов" onDismiss={onDismiss} />);
  expect(screen.getByRole('img', { name: 'Мики' })).toHaveAttribute(
    'data-state',
    'hello',
  );
  act(() => {
    vi.advanceTimersByTime(1600);
  });
  expect(
    screen.getByText('Твой первый урок, Айбек! Жми сюда', {
      selector: '.miki-says__sr',
    }),
  ).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(screen.getByRole('img', { name: 'Мики' })).toHaveAttribute(
    'data-state',
    'idle',
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Закрыть подсказку первого урока' }),
  );
  expect(onDismiss).toHaveBeenCalledOnce();
});

it('shows the complete greeting immediately with reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(<FirstLessonGuide name={null} onDismiss={() => {}} />);
  expect(screen.getByRole('img', { name: 'Мики' })).toHaveAttribute(
    'data-state',
    'idle',
  );
  expect(
    screen.getByRole('button', { name: 'Закрыть подсказку первого урока' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Твой первый урок! Жми сюда', {
      selector: '.miki-says__sr',
    }),
  ).toBeInTheDocument();
});
