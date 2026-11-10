import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuestionCard } from './question-card';
const question = {
  id: 'q1',
  section: 'Математика',
  prompt: 'Чему равно 2 + 2?',
  options: [
    { id: 'a', text: 'Четыре' },
    { id: 'b', text: 'Пять' },
  ],
};
describe('QuestionCard', () => {
  it('renders a labelled question and selects an option with keyboard', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <QuestionCard
        question={question}
        selected={undefined}
        onSelect={onSelect}
      />,
    );
    expect(
      screen.getByRole('group', { name: question.prompt }),
    ).toBeInTheDocument();
    await user.tab();
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledWith('a');
    rerender(
      <QuestionCard question={question} selected="a" onSelect={onSelect} />,
    );
    expect(screen.getByRole('radio', { name: /Четыре/ })).toBeChecked();
  });
  it('prevents changes after expiry', async () => {
    const onSelect = vi.fn();
    render(
      <QuestionCard
        question={question}
        selected="a"
        disabled
        onSelect={onSelect}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: /Пять/ }));
    expect(onSelect).not.toHaveBeenCalled();
  });
});
