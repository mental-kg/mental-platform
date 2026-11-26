import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { learnFixtureQuestion } from '../../../../tests/fixtures/learning-path';
import { SessionQuestion } from './session-question';

it('reveals the hint without submitting the current answer and skips exactly once', async () => {
  const user = userEvent.setup();
  const onAnswer = vi.fn();
  const question = {
    ...learnFixtureQuestion('question', 'Выбери ответ'),
    hint: 'Посмотри на последнюю цифру',
  };
  render(
    <SessionQuestion
      question={question}
      formId="test-question"
      disabled={false}
      submitted={null}
      submittedAnswer={undefined}
      similar={false}
      diagnostic
      onAnswer={onAnswer}
      onValidity={vi.fn()}
    />,
  );

  await user.click(screen.getByRole('radio', { name: /Чётное/ }));
  await user.click(screen.getByRole('button', { name: 'Подсказка' }));
  expect(screen.getByText(question.hint)).toBeVisible();
  expect(onAnswer).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Не знаю' }));
  expect(onAnswer).toHaveBeenCalledTimes(1);
  expect(onAnswer).toHaveBeenCalledWith(null, false);
});
