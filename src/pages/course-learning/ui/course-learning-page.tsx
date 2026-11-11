import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowRight,
  BookOpen,
  Check,
  CircleCheck,
  ListChecks,
  MoreHorizontal,
  RotateCcw,
  Target,
  X,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  lessonPreviewOptions,
  useLessonAction,
  type LessonAction,
  type LessonSnapshot,
} from '@/entities/course-lesson';
import { ApiError } from '@/shared/api';
import { env } from '@/shared/config';
import { Button, AnswerFeedback, MathText } from '@/shared/ui';
import kimi from '@/shared/branding/logos/kimi-sky-blue.svg';
import {
  LessonIllustration,
  LessonCompletionArt,
  LessonReviewArt,
} from './lesson-art';
import { LessonDialog } from './lesson-dialog';
import { ResultCount } from './result-count';
import './course-learning.css';
import { useFeedbackSounds } from '@/shared/lib/audio';

export function CourseLearningPage({ entry }: { entry?: 'lesson' | 'theory' }) {
  const lesson = useQuery(lessonPreviewOptions());
  if (!env.coursePreview)
    return (
      <main className="lesson-unavailable">
        <BookOpen size={42} />
        <h1>Уроки готовятся</h1>
        <p>Обучение появится после публикации материалов.</p>
        <Link to="/assignments" className="ui-button ui-button-primary">
          Вернуться к курсам
        </Link>
      </main>
    );
  if (!lesson.data)
    return (
      <main className="lesson-unavailable">
        <img src={kimi} width="64" height="64" alt="" />
        <h1>
          {lesson.isError ? 'Не удалось открыть урок' : 'Готовим ваш урок'}
        </h1>
        <p role={lesson.isError ? 'alert' : 'status'}>
          {lesson.isError
            ? 'Проверьте соединение и доступ к хранилищу браузера, затем попробуйте снова.'
            : 'Немного теории, пять вопросов и разбор ошибок.'}
        </p>
        {lesson.isError && (
          <Button onClick={() => void lesson.refetch()}>
            Попробовать снова
          </Button>
        )}
        <Link
          to="/assignments"
          search={{ section: 'math_choice' }}
          className="text-link"
        >
          Вернуться к курсу
        </Link>
      </main>
    );
  if (entry && lesson.data.phase === 'intro')
    return <LessonEntry entry={entry} revision={lesson.data.revision} />;
  return (
    <LessonWorkspace
      snapshot={lesson.data}
      readTheory={entry === 'theory'}
      hasEntry={entry !== undefined}
    />
  );
}

function LessonEntry({
  entry,
  revision,
}: {
  entry: 'lesson' | 'theory';
  revision: number;
}) {
  const action = useLessonAction();
  const started = useRef(false);
  const navigate = useNavigate();
  const { mutate } = action;
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate(
      { action: 'start', entry, revision },
      {
        onSuccess: () =>
          void navigate({
            to: '/courses/lesson-preview',
            search: {},
            replace: true,
          }),
      },
    );
  }, [entry, revision, mutate, navigate]);
  return (
    <main className="lesson-unavailable">
      <BookOpen size={42} />
      <h1>{action.isError ? 'Не удалось начать урок' : 'Открываем урок'}</h1>
      <p role={action.isError ? 'alert' : 'status'}>
        {action.isError
          ? 'Проверьте соединение и доступ к хранилищу браузера, затем попробуйте снова.'
          : 'Готовим задания и объяснения.'}
      </p>
      {action.isError && (
        <Button
          onClick={() => {
            mutate({ action: 'start', entry, revision });
          }}
        >
          Попробовать снова
        </Button>
      )}
      <Link
        to="/assignments"
        search={{ section: 'math_choice' }}
        className="text-link"
      >
        Вернуться к курсу
      </Link>
    </main>
  );
}

function LessonWorkspace({
  snapshot: s,
  readTheory,
  hasEntry,
}: {
  snapshot: LessonSnapshot;
  readTheory: boolean;
  hasEntry: boolean;
}) {
  const action = useLessonAction();
  const sounds = useFeedbackSounds();
  const navigate = useNavigate();
  const [selection, setSelection] = useState<{
    revision: number;
    id: string;
  } | null>(null);
  const [dialog, setDialog] = useState<'exit' | 'theory' | 'menu' | null>(
    readTheory && s.phase !== 'theory' ? 'theory' : null,
  );
  const entryCleared = useRef(false);
  useEffect(() => {
    if (!hasEntry || entryCleared.current) return;
    entryCleared.current = true;
    void navigate({ to: '/courses/lesson-preview', search: {}, replace: true });
  }, [hasEntry, navigate]);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = useRef(false);
  const question = s.question;
  const chosen =
    s.feedback?.optionId ??
    (selection?.revision === s.revision ? selection.id : undefined);
  const isQuestion = s.phase === 'question' || s.phase === 'review';
  const theory =
    s.theories[
      s.phase === 'theory' ? s.theoryIndex : (question?.theoryIndex ?? 0)
    ];
  const progress =
    s.phase === 'result'
      ? 100
      : s.phase === 'intro'
        ? 0
        : s.phase === 'theory'
          ? (s.theoryIndex / (s.theories.length + s.total)) * 100
          : ((s.theories.length + s.answered) / (s.theories.length + s.total)) *
            100;
  const screenKey = `${s.phase}:${String(s.theoryIndex)}:${question?.id ?? ''}`;
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [screenKey]);
  async function send(input: LessonAction) {
    if (busy.current) return;
    busy.current = true;
    sounds.prepare();
    try {
      const updated = await action.mutateAsync(input);
      if (input.action === 'answer' && updated.feedback) {
        sounds.play(updated.feedback.correct ? 'success' : 'mistake');
      } else if (updated.phase === 'result') sounds.play('complete');
      else if (updated.phase === 'review-intro') sounds.play('review');
    } catch {
      /* Feedback is rendered from the mutation state. */
    } finally {
      busy.current = false;
    }
  }
  function next() {
    if (isQuestion && !s.feedback) {
      if (chosen)
        void send({ action: 'answer', revision: s.revision, optionId: chosen });
    } else
      void send({
        action: s.phase === 'intro' ? 'start' : 'continue',
        revision: s.revision,
      });
  }
  const close = () =>
    void navigate({ to: '/assignments', search: { section: 'math_choice' } });
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if (
        dialog ||
        action.isPending ||
        !isQuestion ||
        s.feedback ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.repeat
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.matches('input,textarea,select,button,a') ||
          target.isContentEditable)
      )
        return;
      const option = question?.options[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        setSelection({ revision: s.revision, id: option.id });
      }
    }
    window.addEventListener('keydown', handle);
    return () => {
      window.removeEventListener('keydown', handle);
    };
  }, [dialog, action.isPending, isQuestion, s.feedback, s.revision, question]);
  const statusText =
    s.phase === 'intro'
      ? 'Знакомство'
      : s.phase === 'theory'
        ? `Теория · ${String(s.theoryIndex + 1)} из ${String(s.theories.length)}`
        : s.phase === 'review' || s.phase === 'review-intro'
          ? `Повторение · осталось ${String(s.remaining)}`
          : s.phase === 'result'
            ? 'Урок завершён'
            : `Вопрос ${String(Math.min(s.answered + (s.feedback ? 0 : 1), s.total))} из ${String(s.total)}`;
  return (
    <div className="lesson-workspace">
      <header className="lesson-header">
        <div className="lesson-header__inner">
          <button
            className="lesson-icon-button"
            aria-label="Выйти из урока"
            onClick={() => {
              if (s.phase === 'result') close();
              else setDialog('exit');
            }}
          >
            <X size={24} />
          </button>
          <div className="lesson-header__progress">
            <div className="lesson-header__labels">
              <span>{s.title}</span>
              <span>{statusText}</span>
            </div>
            <div
              className="lesson-progress"
              role="progressbar"
              aria-label="Прогресс урока"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <span
                style={{ transform: `scaleX(${String(progress / 100)})` }}
              />
            </div>
          </div>
          <button
            className="lesson-icon-button"
            aria-label={sounds.enabled ? 'Выключить звук' : 'Включить звук'}
            aria-pressed={sounds.enabled}
            title={sounds.enabled ? 'Выключить звук' : 'Включить звук'}
            onClick={sounds.toggle}
          >
            {sounds.enabled ? <Volume2 size={22} /> : <VolumeX size={22} />}
          </button>
          <button
            className="lesson-icon-button"
            aria-label="Меню урока"
            onClick={() => {
              setDialog('menu');
            }}
          >
            <MoreHorizontal size={24} />
          </button>
        </div>
      </header>
      <main className="lesson-main" id="lesson-main">
        {s.phase === 'intro' && (
          <section className="lesson-intro" key={screenKey}>
            <div className="lesson-intro__art">
              <LessonIllustration art="quarters" />
            </div>
            <h1 ref={heading} tabIndex={-1}>
              {s.title}
            </h1>
            <p className="lesson-intro__lead">
              От части целого до скидки в магазине.
              <br />
              Разберём на картинках и закрепим на практике.
            </p>
            <div className="lesson-intro__facts">
              <span>
                <BookOpen size={18} />3 объяснения
              </span>
              <span>
                <ListChecks size={18} />
                {s.total} вопросов
              </span>
              <span>
                <RotateCcw size={18} />
                Повтор ошибок
              </span>
            </div>
          </section>
        )}
        {s.phase === 'theory' && theory && (
          <section className="lesson-theory" key={screenKey}>
            <h1 ref={heading} tabIndex={-1}>
              {theory.title}
            </h1>
            <div className="lesson-theory__grid">
              <div className="lesson-visual">
                <LessonIllustration art={theory.art} />
              </div>
              <div className="lesson-theory__copy">
                <p>
                  <MathText text={theory.body} />
                </p>
                <div className="lesson-formula">
                  <MathText text={theory.formula} />
                </div>
                <div
                  className="lesson-theory__dots"
                  aria-label={`Объяснение ${String(s.theoryIndex + 1)} из ${String(s.theories.length)}`}
                >
                  {s.theories.map((entry, i) => (
                    <span
                      key={entry.title}
                      className={i <= s.theoryIndex ? 'is-read' : ''}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
        {isQuestion && question && (
          <section className="lesson-question" key={screenKey}>
            <h1 ref={heading} tabIndex={-1}>
              <MathText text={question.prompt} />
            </h1>
            <div
              className={`lesson-question__grid ${question.art ? '' : 'lesson-question__grid--images'}`}
            >
              {question.art && (
                <div className="lesson-visual">
                  <LessonIllustration art={question.art} />
                </div>
              )}
              <fieldset
                className={`lesson-options ${question.art ? '' : 'lesson-options--images'}`}
                disabled={action.isPending || Boolean(s.feedback)}
              >
                <legend className="sr-only">Выберите один ответ</legend>
                {question.options.map((option) => {
                  const selected = chosen === option.id;
                  const result =
                    s.feedback && selected
                      ? s.feedback.correct
                        ? 'correct'
                        : 'incorrect'
                      : '';
                  return (
                    <label
                      key={option.id}
                      className={`lesson-option ${selected ? 'is-selected' : ''} ${result ? `is-${result}` : ''}`}
                    >
                      <input
                        type="radio"
                        name="lesson-answer"
                        aria-label={option.text}
                        value={option.id}
                        checked={selected}
                        onChange={() => {
                          setSelection({ revision: s.revision, id: option.id });
                        }}
                      />
                      {option.art ? (
                        <>
                          <LessonIllustration art={option.art} />
                          <span className="lesson-option__caption">
                            {option.text}
                          </span>
                        </>
                      ) : (
                        <span className="lesson-option__text">
                          <MathText text={option.text} />
                        </span>
                      )}
                      {result && (
                        <span
                          className="lesson-option__result"
                          aria-hidden="true"
                        >
                          {result === 'correct' ? (
                            <Check size={20} />
                          ) : (
                            <X size={20} />
                          )}
                        </span>
                      )}
                    </label>
                  );
                })}
              </fieldset>
            </div>
            <div className="lesson-question__help">
              {s.feedback
                ? 'Изучите объяснение или нажмите «Продолжить».'
                : s.phase === 'review'
                  ? 'Ещё одна попытка. Можно вернуться к теории.'
                  : 'Выберите ответ, затем нажмите «Проверить».'}
              {s.streak >= 2 && (
                <span>
                  <Zap size={16} />
                  {s.streak} верных подряд в уроке
                </span>
              )}
            </div>
          </section>
        )}
        {s.phase === 'review-intro' && (
          <section className="lesson-interlude lesson-review" key={screenKey}>
            <LessonReviewArt />
            <h1 ref={heading} tabIndex={-1}>
              Закрепим сложные моменты
            </h1>
            <p>
              Вернёмся к вопросам, в которых были ошибки.
              <br />
              Теперь у вас есть объяснения — попробуйте ещё раз.
            </p>
            <span className="lesson-interlude__count">
              Вопросов для повторения: {s.remaining}
            </span>
          </section>
        )}
        {s.phase === 'result' && (
          <section className="lesson-interlude lesson-result" key={screenKey}>
            <LessonCompletionArt />
            <h1 ref={heading} tabIndex={-1}>
              Урок завершён!
            </h1>
            <p>
              {s.mistakes
                ? 'Вы разобрали ошибки и закрепили тему.'
                : 'Все ответы верны с первой попытки. Отличная работа!'}
            </p>
            <dl className="lesson-result__stats">
              <div>
                <Target size={24} />
                <dt>С первой попытки</dt>
                <dd>
                  <ResultCount
                    value={Math.round((s.correct / s.total) * 100)}
                    suffix="%"
                  />
                </dd>
              </div>
              <div>
                <CircleCheck size={24} />
                <dt>Верных ответов</dt>
                <dd>
                  <ResultCount value={s.correct} /> из {s.total}
                </dd>
              </div>
              <div>
                <RotateCcw size={24} />
                <dt>Ошибок исправлено</dt>
                <dd>
                  <ResultCount value={s.reviewed} />
                </dd>
              </div>
            </dl>
            <div className="lesson-result__actions">
              <Button onClick={close}>
                Вернуться к курсу <ArrowRight size={18} />
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  void send({ action: 'restart', revision: s.revision })
                }
                loading={action.isPending}
              >
                Повторить урок
              </Button>
            </div>
            {action.isError && (
              <p className="lesson-save-error" role="alert">
                Не удалось начать заново. Попробуйте ещё раз.
              </p>
            )}
          </section>
        )}
      </main>
      {s.phase !== 'result' && (
        <footer
          className={`lesson-footer ${s.feedback ? (s.feedback.correct ? 'lesson-footer--correct' : 'lesson-footer--incorrect') : ''}`}
        >
          <div className="lesson-footer__inner">
            <div className="lesson-footer__message" role="status">
              {s.feedback ? (
                <AnswerFeedback
                  correct={s.feedback.correct}
                  description={
                    s.feedback.correct
                      ? 'Так держать. Можно двигаться дальше.'
                      : 'Посмотрите объяснение и попробуйте позже.'
                  }
                />
              ) : (
                <span className="lesson-footer__hint">
                  {s.phase === 'intro'
                    ? 'Учитесь в своём темпе'
                    : s.phase === 'theory'
                      ? 'Сначала поймём, потом потренируемся'
                      : s.phase === 'review-intro'
                        ? 'Ошибки — часть обучения'
                        : 'Не торопитесь. Время не ограничено.'}
                </span>
              )}
            </div>
            <div className="lesson-footer__actions">
              {isQuestion && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDialog('theory');
                  }}
                >
                  {s.feedback && !s.feedback.correct ? 'Почему?' : 'Теория'}
                </Button>
              )}
              <Button
                onClick={next}
                disabled={isQuestion && !s.feedback && !chosen}
                loading={action.isPending}
                loadingLabel="Сохраняем…"
              >
                {s.phase === 'intro'
                  ? 'Начать урок'
                  : s.phase === 'review-intro'
                    ? 'Повторить ошибки'
                    : isQuestion && !s.feedback
                      ? 'Проверить'
                      : s.phase === 'theory' &&
                          s.theoryIndex === s.theories.length - 1
                        ? 'К вопросам'
                        : 'Продолжить'}
                <ArrowRight size={18} />
              </Button>
            </div>
            {action.isError && (
              <p className="lesson-save-error" role="alert">
                {action.error instanceof ApiError && action.error.status === 409
                  ? 'Урок изменился в другой вкладке. Данные обновлены; проверьте текущий шаг.'
                  : 'Не удалось сохранить шаг. Проверьте соединение и хранилище браузера, затем повторите действие.'}
              </p>
            )}
          </div>
        </footer>
      )}
      <LessonDialog
        open={dialog === 'theory'}
        onOpenChange={(v) => {
          if (!v) setDialog(null);
        }}
        title={
          s.feedback && !s.feedback.correct
            ? 'Разберём ответ'
            : (theory?.title ?? 'Теория')
        }
        description={
          <MathText text={s.feedback?.explanation ?? theory?.body ?? ''} />
        }
      >
        {theory && (
          <>
            <div className="lesson-dialog__art">
              <LessonIllustration art={theory.art} />
            </div>
            <p className="lesson-formula">
              <MathText text={theory.formula} />
            </p>
          </>
        )}
        <Button
          fullWidth
          onClick={() => {
            setDialog(null);
          }}
        >
          Вернуться к вопросу
        </Button>
      </LessonDialog>
      <LessonDialog
        open={dialog === 'exit'}
        onOpenChange={(v) => {
          if (!v) setDialog(null);
        }}
        title="Продолжить позже?"
        description="Подтверждённые шаги останутся в этом браузере. Неотправленный выбранный ответ не сохранится."
      >
        <div className="lesson-dialog__actions">
          <Button variant="outline" onClick={close} disabled={action.isPending}>
            Выйти из урока
          </Button>
          <Button
            onClick={() => {
              setDialog(null);
            }}
          >
            Остаться
          </Button>
        </div>
      </LessonDialog>
      <LessonDialog
        open={dialog === 'menu'}
        onOpenChange={(v) => {
          if (!v) setDialog(null);
        }}
        title="Об уроке"
        description="Три объяснения, пять вопросов и разбор сложных моментов."
      >
        <ul className="lesson-menu-list">
          <li>Можно выйти и продолжить в этом браузере.</li>
          <li>Клавиши 1–4 выбирают ответ, когда фокус вне кнопок.</li>
          <li>Проверьте ответ кнопкой, затем откройте объяснение.</li>
        </ul>
        <Button
          fullWidth
          onClick={() => {
            setDialog(null);
          }}
        >
          Продолжить обучение
        </Button>
      </LessonDialog>
    </div>
  );
}
