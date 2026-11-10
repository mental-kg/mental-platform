import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Alert } from './alert';
import { TextField } from './text-field';
import { Progress } from './progress';

it('announces errors urgently and success politely; dismisses only explicitly', async () => {
  const dismiss = vi.fn();
  render(
    <>
      <Alert variant="error" title="Failed">
        Retry later
      </Alert>
      <Alert variant="success" title="Saved" onDismiss={dismiss} />
      <Alert title="Help" role="note" />
    </>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Failed');
  expect(screen.getByRole('status')).toHaveTextContent('Saved');
  expect(screen.getByRole('note')).toHaveTextContent('Help');
  await userEvent.click(
    screen.getByRole('button', { name: 'Закрыть уведомление' }),
  );
  expect(dismiss).toHaveBeenCalledOnce();
});

it('associates field errors and hints with the input without losing external descriptions', () => {
  const { rerender } = render(<TextField label="Name" hint="Your name" />);
  expect(
    screen.getByRole('textbox', { name: 'Name' }),
  ).toHaveAccessibleDescription('Your name');
  rerender(
    <>
      <p id="external">Required</p>
      <TextField
        label="Name"
        error="Enter a name"
        aria-describedby="external"
      />
    </>,
  );
  expect(screen.getByRole('textbox')).toBeInvalid();
  expect(screen.getByRole('textbox')).toHaveAccessibleDescription(
    'Required Enter a name',
  );
});

it('bounds progress and supports indeterminate loading', () => {
  const { rerender } = render(
    <Progress label="Progress" value={150} max={10} />,
  );
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '10');
  rerender(<Progress label="Loading" />);
  expect(screen.getByRole('progressbar')).not.toHaveAttribute('value');
});
