import { useState } from 'react';
import { it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuestionNavigator } from './question-navigator';
it('navigates between questions and reports answered state', async () => {
  const questions = [1, 2, 3].map((id) => ({
    id: String(id),
    section: 'Математика',
    prompt: 'Задание',
    options: [
      { id: 'a', text: 'А' },
      { id: 'b', text: 'Б' },
    ],
  }));
  function Harness() {
    const [index, setIndex] = useState(0);
    return (
      <QuestionNavigator
        questions={questions}
        answers={{ '1': { optionId: 'a', sequence: 1 } }}
        currentIndex={index}
        onNavigate={setIndex}
        finishing={false}
        onFinish={() => undefined}
      />
    );
  }
  render(<Harness />);
  expect(
    screen.getByRole('button', { name: 'Вопрос 1, отвечен' }),
  ).toHaveAttribute('aria-current', 'step');
  await userEvent.click(
    screen.getByRole('button', { name: 'Вопрос 3, без ответа' }),
  );
  expect(
    screen.getByRole('button', { name: 'Вопрос 3, без ответа' }),
  ).toHaveAttribute('aria-current', 'step');
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '1');
});
