import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import {
  ArrowLeft,
  ArrowRight,
  Flag,
  Grid2X2,
  LockKeyhole,
} from 'lucide-react';
import {
  ComparisonCard,
  comparisonOptions,
  type ComparisonQuestion,
} from '@/entities/question';
import type { TimedAttempt } from '@/entities/exam-attempt';
import {
  Alert,
  Button,
  ChoiceCard,
  ConfirmDialog,
  ErrorState,
  LoadingState,
  Progress,
  Sheet,
} from '@/shared/ui';
import { useExamController } from '../model/use-exam-controller';
import { useCountdown } from '../model/use-countdown';
import type { ExamController } from '../model/controller';
import { ExamTimer } from './exam-timer';
import { SaveIndicator } from './save-indicator';
import { MathQuestionNavigator } from './math-question-navigator';

function MathSession({
  controller,
  attempt,
  questions,
  onFinished,
}: {
  controller: ExamController;
  attempt: TimedAttempt;
  questions: ComparisonQuestion[];
  onFinished: () => void;
}) {
  const { journal, finishing, error } = useStore(controller.store);
  const [expired, setExpired] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const index = Math.min(journal.currentIndex, questions.length - 1);
  const question = questions[index];
  const answer = question ? journal.answers[question.id] : undefined;
  const seconds = useCountdown(attempt);
  const locked =
    finishing ||
    expired ||
    seconds === 0 ||
    (answer?.sequence ?? 0) >= (attempt.maxCorrectionsPerQuestion ?? 1) + 1;
  const answered = Object.keys(journal.answers).length;
  const finish = () => {
    void controller
      .finish(expired || seconds === 0)
      .then(onFinished)
      .catch(() => undefined);
  };
  useEffect(() => {
    if (expired)
      void controller
        .finish(true)
        .then(onFinished)
        .catch(() => undefined);
  }, [expired, controller, onFinished]);
  useEffect(() => {
    const choose = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        !question ||
        locked ||
        event.repeat ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        document.querySelector('[role="dialog"], [role="alertdialog"]')
      )
        return;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.matches(
            'textarea, select, input:not([type="radio"]):not([type="checkbox"])',
          ))
      )
        return;
      const option = comparisonOptions[Number(event.key) - 1];
      if (/^[1-4]$/.test(event.key) && option) {
        event.preventDefault();
        controller.choose(question.id, option.id);
      }
    };
    window.addEventListener('keydown', choose);
    return () => {
      window.removeEventListener('keydown', choose);
    };
  }, [controller, question, locked]);
  function navigate(next: number) {
    controller.navigate(next);
    setSheetOpen(false);
    heading.current?.focus();
  }
  if (!question)
    return (
      <ErrorState error="Не удалось получить задания. Обновите страницу." />
    );
  const navigation = (
    <MathQuestionNavigator
      questions={questions}
      answers={journal.answers}
      flags={journal.flags ?? {}}
      currentIndex={index}
      onNavigate={navigate}
    />
  );
  return (
    <div className="math-session">
      <div className="math-session-bar">
        <div>
          <h1>Математика · часть I</h1>
          <span className="muted-text">Пробный ОРТ</span>
        </div>
        <ExamTimer
          attempt={attempt}
          onExpire={() => {
            setExpired(true);
          }}
        />
        <ConfirmDialog
          safeCancel
          disabled={finishing}
          trigger="Завершить"
          title="Завершить пробный тест?"
          description={`Отвечено: ${String(answered)} из 30. Без ответа: ${String(30 - answered)}. До конца: ${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}.${answered < 30 ? ' Можно вернуться к пропущенным заданиям.' : ''}`}
          confirmLabel="Завершить тест"
          cancelLabel="Вернуться к вопросам"
          onConfirm={finish}
        />
      </div>
      <Progress
        label="Прогресс попытки"
        value={answered}
        max={questions.length}
      />
      <div className="math-session-layout">
        <section className="math-paper" aria-label="Математическое задание">
          <div className="math-question-top">
            <h2 ref={heading} tabIndex={-1}>
              Задание {index + 1} <span>из 30</span>
            </h2>
            <SaveIndicator controller={controller} />
          </div>
          <div key={question.id} className="math-question-transition">
            <ComparisonCard question={question} />
            <fieldset className="question-options" disabled={locked}>
              <legend className="math-answer-legend">
                Выберите одно утверждение
              </legend>
              {comparisonOptions.map((option) => (
                <ChoiceCard
                  key={option.id}
                  name={question.id}
                  value={option.id}
                  marker={option.letter}
                  label={option.text}
                  checked={answer?.optionId === option.id}
                  onChange={() => {
                    controller.choose(question.id, option.id);
                  }}
                />
              ))}
            </fieldset>
          </div>
          <div className="math-answer-status" role="status">
            {(answer?.sequence ?? 0) >= 2 ? (
              <>
                <LockKeyhole size={16} aria-hidden="true" />
                Ответ зафиксирован. Одно исправление уже использовано.
              </>
            ) : answer ? (
              'Ответ можно изменить ещё один раз.'
            ) : (
              'Первый выбор и одно исправление. Клавиши 1–4 выбирают ответ.'
            )}
          </div>
          <Button
            variant="ghost"
            className="math-flag"
            aria-pressed={Boolean(journal.flags?.[question.id])}
            disabled={finishing || expired}
            onClick={() => {
              controller.toggleFlag(question.id);
            }}
          >
            <Flag size={16} aria-hidden="true" />
            {journal.flags?.[question.id]
              ? 'Отмечено — снять отметку'
              : 'Отметить, чтобы вернуться'}
          </Button>
          {expired && (
            <Alert variant="warning" title="Время истекло">
              Редактирование закрыто. Для получения результата необходимо
              соединение. Сервер учтёт ответы, принятые до дедлайна.
            </Alert>
          )}
          {error && (
            <Alert
              variant="error"
              title="Действие не завершено"
              action={
                <Button
                  variant="outline"
                  disabled={finishing}
                  onClick={() => {
                    if (expired) finish();
                    else void controller.retry();
                  }}
                >
                  {expired ? 'Получить результат' : 'Повторить сохранение'}
                </Button>
              }
            >
              {error}
            </Alert>
          )}
          {finishing && <p role="status">Завершаем попытку…</p>}
          <div className="math-question-footer">
            <Button
              variant="outline"
              disabled={index === 0 || finishing}
              onClick={() => {
                navigate(index - 1);
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Назад
            </Button>
            <div className="math-mobile-nav">
              <Sheet
                open={sheetOpen}
                onOpenChange={setSheetOpen}
                title="Вопросы пробника"
                description="Выберите номер, чтобы перейти к заданию."
                trigger={
                  <Button
                    variant="outline"
                    aria-label={`Вопросы ${String(answered)}/30`}
                  >
                    <Grid2X2 size={17} aria-hidden="true" />
                    <span>{answered}/30</span>
                  </Button>
                }
              >
                {navigation}
              </Sheet>
            </div>
            <Button
              disabled={index === 29 || finishing}
              onClick={() => {
                navigate(index + 1);
              }}
            >
              Далее
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </section>
        <aside className="math-desktop-nav">
          {navigation}
          <p className="sidebar-note">
            Г — недостаточно информации для сравнения. Это ответ, а не пропуск.
          </p>
        </aside>
      </div>
    </div>
  );
}
export function MathWorkspace({
  attempt,
  questions,
  onFinished,
}: {
  attempt: TimedAttempt;
  questions: ComparisonQuestion[];
  onFinished: () => void;
}) {
  const [initialAttempt] = useState(attempt);
  const state = useExamController(initialAttempt);
  if (state.kind === 'loading')
    return <LoadingState text="Восстанавливаем и синхронизируем ответы…" />;
  if (state.kind === 'error')
    return (
      <ErrorState
        error={state.message}
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  return (
    <MathSession
      controller={state.controller}
      attempt={attempt}
      questions={questions}
      onFinished={onFinished}
    />
  );
}
