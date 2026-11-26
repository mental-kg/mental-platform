import { useEffect, useRef, useState } from 'react';
import type { LearnQuestion, LearnReceipt } from '@/entities/learning-path';
import { QuestionContent } from '@/features/learn-material';
import { AnswerFeedback, Button, MathText, TextField } from '@/shared/ui';

export function SessionQuestion({
  question,
  label,
  formId,
  disabled,
  submitted,
  submittedAnswer,
  similar,
  onAnswer,
  diagnostic,
  onValidity,
}: {
  question: LearnQuestion;
  label: string;
  formId: string;
  disabled: boolean;
  submitted: LearnReceipt | null;
  submittedAnswer: string | null | undefined;
  similar: boolean;
  diagnostic: boolean;
  onAnswer: (answer: string | null, hintUsed: boolean) => void;
  onValidity: (id: string, valid: boolean) => void;
}) {
  const [answer, setAnswer] = useState('');
  const [hintUsed, setHintUsed] = useState(false);
  const body = useRef<HTMLFormElement>(null);
  const locked = Boolean(submitted) || disabled;
  const chosen = submitted ? (submittedAnswer ?? '') : answer;

  function select(value: string) {
    setAnswer(value);
    onValidity(question.id, Boolean(value.trim()));
  }

  useEffect(() => {
    body.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (question.answerKind === 'input' || locked) return;
    function keydown(event: KeyboardEvent) {
      const active = event.target;
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.repeat ||
        (active instanceof Element &&
          active.closest(
            '[role="dialog"], [role="alertdialog"], textarea, input:not([type=radio]), select',
          ))
      )
        return;
      const digit = Number(event.key);
      const keys = 'абвгд';
      const latin = 'abcde';
      const key = event.key.toLowerCase();
      const index =
        digit >= 1 && digit <= 5
          ? digit - 1
          : Math.max(keys.indexOf(key), latin.indexOf(key));
      if (key.length !== 1 || !Number.isInteger(index)) return;
      const option = question.options[index];
      if (!option) return;
      event.preventDefault();
      setAnswer(option.id);
      onValidity(question.id, true);
    }
    window.addEventListener('keydown', keydown);
    return () => {
      window.removeEventListener('keydown', keydown);
    };
  }, [locked, onValidity, question]);

  return (
    <form
      id={formId}
      ref={body}
      className="learn-question"
      onSubmit={(event) => {
        event.preventDefault();
        if (!locked && answer.trim()) onAnswer(answer.trim(), hintUsed);
      }}
    >
      <p className="learn-question-label">
        {similar ? 'Похожая задача' : label}
      </p>
      <QuestionContent question={question} />
      {question.answerKind === 'input' ? (
        <TextField
          label="Впиши ответ"
          name="learn-answer"
          value={chosen}
          inputMode="text"
          maxLength={300}
          disabled={locked}
          autoComplete="off"
          onChange={(event) => {
            select(event.target.value);
          }}
        />
      ) : (
        <fieldset className="learn-answer-options" disabled={locked}>
          <legend className="sr-only">Выбери один ответ</legend>
          {question.options.map((option) => {
            const feedback = submitted?.feedback;
            const correct = feedback?.correctAnswer === option.id;
            const state = correct
              ? 'correct'
              : feedback && !feedback.isCorrect && chosen === option.id
                ? 'incorrect'
                : undefined;
            return (
              <label
                key={option.id}
                className="learn-answer-option answer-feedback-option"
                data-answer-result={state}
              >
                <input
                  type="radio"
                  name="learn-answer"
                  value={option.id}
                  checked={chosen === option.id}
                  onChange={() => {
                    select(option.id);
                  }}
                />
                <span className="learn-answer-letter">{option.id}</span>
                <span>
                  <MathText text={option.text} />
                </span>
                {state && (
                  <span className="sr-only">
                    {state === 'correct' ? 'Верный ответ' : 'Неверный ответ'}
                  </span>
                )}
              </label>
            );
          })}
        </fieldset>
      )}
      {question.hint &&
        (hintUsed ? (
          <p className="learn-question-hint">
            <MathText text={question.hint} />
          </p>
        ) : (
          <Button
            variant="ghost"
            disabled={locked}
            onClick={() => {
              setHintUsed(true);
            }}
          >
            Подсказка
          </Button>
        ))}
      {diagnostic && !submitted && (
        <Button
          variant="ghost"
          disabled={locked}
          onClick={() => {
            onAnswer(null, false);
          }}
        >
          Не знаю
        </Button>
      )}
    </form>
  );
}

export function SessionFeedback({
  receipt,
  question,
}: {
  receipt: LearnReceipt;
  question: LearnQuestion;
}) {
  const grade = receipt.feedback;
  if (!grade)
    return (
      <p role="status" className="learn-receipt-status">
        Ответ принят
      </p>
    );
  const correct =
    question.options.find(({ id }) => id === grade.correctAnswer)?.text ??
    grade.correctAnswer;
  return (
    <div role="status">
      <AnswerFeedback
        correct={grade.isCorrect}
        description={
          <>
            {(grade.explanation || grade.solution) && (
              <p>
                <MathText text={grade.explanation ?? grade.solution} />
              </p>
            )}
            {!grade.isCorrect && (
              <p>
                Правильный ответ: <MathText text={correct} />
              </p>
            )}
            {grade.explanation &&
              grade.solution &&
              grade.solution !== grade.explanation && (
                <details>
                  <summary>Решение</summary>
                  <MathText text={grade.solution} />
                </details>
              )}
            {receipt.similar && <p>Сейчас будет похожая задача.</p>}
          </>
        }
      />
    </div>
  );
}
