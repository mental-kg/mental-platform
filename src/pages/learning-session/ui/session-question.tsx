import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MikiSpeech } from '@/shared/ui/miki';
import type { LearnQuestion, LearnReceipt } from '@/entities/learning-path';
import { QuestionContent } from '@/features/learn-material';
import {
  AnswerFeedback,
  Button,
  LessonChoice,
  focusLessonHeading,
  LessonDialog,
  LessonExplanationText,
  MathText,
  TextField,
} from '@/shared/ui';
import { optionsGridClass } from '@/shared/lib/options-grid';

export function SessionQuestion({
  question,
  actions,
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
  actions?: ReactNode;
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
  const body = useRef<HTMLElement>(null);
  const locked = Boolean(submitted) || disabled;
  const chosen = submitted ? (submittedAnswer ?? '') : answer;

  function select(value: string) {
    setAnswer(value);
    onValidity(question.id, Boolean(value.trim()));
  }

  useEffect(() => {
    focusLessonHeading(body.current?.querySelector('h2') ?? null);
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
    <section
      ref={body}
      className="lesson-question lesson-question--practice learn-question"
    >
      {similar && <p className="learn-question-label">Похожая задача</p>}
      <QuestionContent question={question} actions={actions} />
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          if (!locked && answer.trim()) onAnswer(answer.trim(), hintUsed);
        }}
      >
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
          <fieldset
            className={`lesson-options ${optionsGridClass(question.options)}`}
            disabled={locked}
          >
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
                <LessonChoice
                  key={option.id}
                  group="learn-answer"
                  marker={option.id}
                  text={option.text}
                  selected={chosen === option.id}
                  result={state}
                  onSelect={() => {
                    select(option.id);
                  }}
                />
              );
            })}
          </fieldset>
        )}
        <p className="lesson-question__help">
          {submitted
            ? submitted.feedback
              ? 'Можно разобрать ответ или продолжить занятие.'
              : 'Можно переходить дальше.'
            : question.answerKind === 'input'
              ? 'Впиши ответ и нажми «Проверить ответ».'
              : 'Выбери вариант и нажми «Проверить ответ».'}
        </p>
        {question.hint &&
          (hintUsed ? (
            <p className="learn-question-hint">
              <MathText text={question.hint} />
            </p>
          ) : (
            <Button
              type="button"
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
            type="button"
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
    </section>
  );
}

function correctText(question: LearnQuestion, answer: string) {
  return question.options.find(({ id }) => id === answer)?.text ?? answer;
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
      <p className="lesson-footer__receipt learn-receipt-status">
        Ответ принят
      </p>
    );
  return (
    <AnswerFeedback
      correct={grade.isCorrect}
      description={
        <>
          {grade.isCorrect ? (
            'Можно двигаться дальше.'
          ) : (
            <p>
              Правильный ответ:{' '}
              <MathText text={correctText(question, grade.correctAnswer)} />
            </p>
          )}
          {receipt.similar && <p>Сейчас будет похожая задача.</p>}
        </>
      }
    />
  );
}

export function SessionExplanation({
  receipt,
  question,
  open,
  onOpenChange,
}: {
  receipt: LearnReceipt;
  question: LearnQuestion;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const grade = receipt.feedback;
  if (!grade) return null;
  const explanation = grade.explanation?.trim();
  const solution = grade.solution.trim();
  return (
    <LessonDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Разберём ответ"
      description="Посмотри, как получить правильный ответ."
      className="lesson-explanation-dialog"
    >
      <div className="lesson-explanation">
        <section
          className="lesson-explanation__answer"
          aria-label="Правильный ответ"
        >
          <div className="miki-heading">
            <MikiSpeech decorative messageKey={question.id} />
            <h3>
              Правильный ответ
              {question.options.length ? ` · ${grade.correctAnswer}` : ''}
            </h3>
          </div>
          <LessonExplanationText
            text={correctText(question, grade.correctAnswer)}
          />
        </section>
        {explanation && (
          <section>
            <h3>Почему так</h3>
            <LessonExplanationText text={explanation} />
          </section>
        )}
        {solution && solution !== explanation && (
          <section>
            <h3>Решение</h3>
            <LessonExplanationText text={solution} />
          </section>
        )}
      </div>
      <div className="lesson-dialog__actions">
        <Button
          onClick={() => {
            onOpenChange(false);
          }}
        >
          Понятно
        </Button>
      </div>
    </LessonDialog>
  );
}
