import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Checkbox } from './checkbox';
import { Radio } from './radio';
import { ChoiceCard } from './choice-card';

it('supports a form ref, Space, form submission and reset', async () => {
  const ref = createRef<HTMLInputElement>();
  render(
    <form aria-label="Preferences">
      <label>
        <Checkbox ref={ref} name="topic" value="math" />
        Math
      </label>
      <button type="reset">Reset</button>
    </form>,
  );
  const user = userEvent.setup();
  await user.tab();
  expect(ref.current).toHaveFocus();
  await user.keyboard(' ');
  expect(screen.getByRole('checkbox')).toBeChecked();
  const form = screen.getByRole('form');
  expect(form).toBeInstanceOf(HTMLFormElement);
  expect(new FormData(form as HTMLFormElement).get('topic')).toBe('math');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(screen.getByRole('checkbox')).not.toBeChecked();
});

it('sets and clears indeterminate and respects disabled fieldsets', async () => {
  const change = vi.fn();
  const { rerender } = render(<Checkbox aria-label="All" indeterminate />);
  expect(screen.getByRole('checkbox')).toBePartiallyChecked();
  rerender(<Checkbox aria-label="All" indeterminate={false} />);
  expect(screen.getByRole('checkbox')).not.toBePartiallyChecked();
  rerender(
    <fieldset disabled>
      <label>
        <Checkbox onChange={change} />
        Unavailable
      </label>
    </fieldset>,
  );
  await userEvent.click(screen.getByRole('checkbox'));
  expect(change).not.toHaveBeenCalled();
});

it('keeps native radio grouping and accessible label/description', async () => {
  render(
    <fieldset>
      <legend>Choose</legend>
      <label>
        <Radio name="options" defaultChecked />
        First
      </label>
      <ChoiceCard
        name="options"
        label="Second"
        description="Details"
        marker="B"
      />
    </fieldset>,
  );
  await userEvent.click(screen.getByRole('radio', { name: 'Second' }));
  expect(screen.getByRole('radio', { name: 'Second' })).toBeChecked();
  expect(
    screen.getByRole('radio', { name: 'Second' }),
  ).toHaveAccessibleDescription('Details');
  expect(screen.getByRole('radio', { name: 'First' })).not.toBeChecked();
});

it('exposes grading feedback as a description without changing the answer name', () => {
  render(<ChoiceCard label="20" feedback="correct" disabled />);
  expect(screen.getByRole('radio', { name: '20' })).toHaveAccessibleDescription(
    'Верно',
  );
});
