import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, ArrowRight, LockKeyhole, RotateCcw, X } from 'lucide-react';
import { Button, MathExpression } from '@/shared/ui';
import { aiLessons, aiTutorConfig, type LessonId } from '../data/ai-lessons';
import {
  readTutorProgress,
  saveTutorProgress,
  type TutorProgress,
} from '../model/ai-tutor-state';
import type { AccessLevel } from '../model/report';
import type { Question } from '../model/exam';

function AlgebraBoard({
  step,
  simple,
  replay,
}: {
  step: number;
  simple: boolean;
  replay: number;
}) {
  return (
    <div className="ai-algebra-board" key={replay}>
      <div className="ai-algebra-problem">
        <div>
          <span>Известно</span>
          <MathExpression value={'x+\\frac{1}{x}=3'} format="latex" />
        </div>
        <ArrowRight size={20} aria-hidden="true" />
        <div>
          <span>Найти</span>
          <MathExpression value={'x^3+\\frac{1}{x^3}=\\;?'} format="latex" />
        </div>
      </div>
      <div className="ai-algebra-work" aria-live="polite">
        {aiLessons.algebra.steps.slice(1, step + 1).map((line) =>
          line.formula ? (
            <div className="ai-algebra-line" key={line.title}>
              <span>{line.title}</span>
              <MathExpression value={line.formula} format="latex" />
            </div>
          ) : null,
        )}
      </div>
      {simple && (
        <p className="ai-board-note">
          Куб суммы включает лишние части. Они равны 9 — убери их из 27.
        </p>
      )}
    </div>
  );
}

function ReadingBoard({ step, replay }: { step: number; replay: number }) {
  return (
    <div className="ai-reading-board" key={replay}>
      <p>
        В библиотеке стало больше старшеклассников. Они приходили готовиться к
        экзаменам, но{' '}
        <mark data-active={step >= 1}>не всегда находили свободные места</mark>.{' '}
        <mark data-active={step >= 2}>Поэтому</mark> библиотека открыла ещё один
        читальный зал.
      </p>
      {step >= 3 && (
        <div className="ai-reading-evidence">
          Причина: не хватало мест → решение: открыть зал
        </div>
      )}
    </div>
  );
}

export function AiTutor({
  access,
  attemptId,
  launch,
  onOffer,
}: {
  access: AccessLevel;
  attemptId: string;
  launch: { id: number; question: Question; trigger: HTMLButtonElement } | null;
  onOffer: (trigger: HTMLButtonElement) => void;
}) {
  const [open, setOpen] = useState(launch !== null);
  const [lessonId, setLessonId] = useState<LessonId>('algebra');
  const [progress, setProgress] = useState<TutorProgress>(() =>
    readTutorProgress(attemptId, 'algebra'),
  );
  const [questionInput, setQuestionInput] = useState('');
  const [reply, setReply] = useState('');
  const [replay, setReplay] = useState(0);
  const [storageError, setStorageError] = useState(false);
  const [context, setContext] = useState<Question | null>(
    launch?.question ?? null,
  );
  const triggerRef = useRef<HTMLButtonElement | null>(launch?.trigger ?? null);
  const lesson = aiLessons[lessonId];
  const isReadingLocked = access === 'free' && lessonId === 'reading';
  const currentStep = lesson.steps[progress.step] ?? {
    title: 'Начало',
    message: '',
  };
  const chooseLesson = (id: LessonId) => {
    setLessonId(id);
    setProgress(readTutorProgress(attemptId, id));
    setReply('');
    setContext(null);
    setReplay((current) => current + 1);
  };
  const commit = (next: TutorProgress) => {
    setProgress(next);
    if (!saveTutorProgress(attemptId, lessonId, next)) setStorageError(true);
  };
  const ask = (value: string) => {
    const normalized = value.trim().toLocaleLowerCase('ru');
    const intent = Object.keys(lesson.questions).find((item) =>
      normalized.includes(item.toLocaleLowerCase('ru')),
    );
    setReply(
      intent
        ? (lesson.questions[intent] ?? '')
        : 'Сейчас доступны подготовленные разборы. Выбери вопрос ниже.',
    );
    setQuestionInput('');
  };
  const requestSubscription = (trigger: HTMLButtonElement) => {
    setOpen(false);
    onOffer(triggerRef.current ?? trigger);
  };
  return (
    <>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="report-dialog-overlay" />
          <Dialog.Content
            className="ai-tutor-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              triggerRef.current?.focus();
            }}
          >
            <div className="ai-tutor-head">
              <div>
                <span>ИИ-помощник mental</span>
                <Dialog.Title>{lesson.title}</Dialog.Title>
                <Dialog.Description className="ai-tutor-description">
                  Пошаговый пример решения и самостоятельная практика.
                </Dialog.Description>
              </div>
              <Dialog.Close
                className="report-dialog-close"
                aria-label="Закрыть"
              >
                <X size={20} />
              </Dialog.Close>
            </div>
            {access === 'premium' && (
              <div className="ai-tutor-tabs" role="group" aria-label="Уроки">
                {aiTutorConfig.demoFullLessonIds.map((id) => (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={lessonId === id}
                    onClick={() => {
                      chooseLesson(id);
                    }}
                  >
                    {id === 'algebra' ? 'Алгебра' : 'Чтение'}
                  </button>
                ))}
              </div>
            )}
            {context && (
              <p className="ai-tutor-context">
                Задание {context.sectionPosition} · {context.topic} пока без
                подготовленного ИИ-сценария. Ниже открыт отдельный авторский
                пример; он не относится к твоему ответу.
              </p>
            )}
            {!isReadingLocked && (
              <p className="ai-tutor-mobile-prompt">{lesson.prompt}</p>
            )}
            {isReadingLocked ? (
              <div className="ai-tutor-locked">
                <h3>Чтение: найди доказательство</h3>
                <p>
                  Во втором демоуроке подсвечивается фраза, которая подтверждает
                  ответ.
                </p>
                <Button
                  onClick={(event) => {
                    requestSubscription(event.currentTarget);
                  }}
                >
                  Посмотреть демо полного доступа
                </Button>
              </div>
            ) : (
              <div className="ai-tutor-layout">
                <div className="ai-tutor-chat">
                  <h3>
                    {access === 'premium'
                      ? 'Спросить помощника'
                      : 'Разбор по шагам'}
                  </h3>
                  <p className="ai-tutor-prompt">{lesson.prompt}</p>
                  <p
                    className="ai-tutor-message"
                    key={`${lessonId}-${String(progress.step)}-${String(replay)}`}
                  >
                    {currentStep.message}
                  </p>
                  {reply && (
                    <p className="ai-tutor-reply" role="status" key={reply}>
                      {reply}
                    </p>
                  )}
                  {access === 'premium' ? (
                    <>
                      <div className="ai-tutor-quick">
                        {Object.keys(lesson.questions).map((item) => (
                          <button
                            type="button"
                            key={item}
                            onClick={() => {
                              ask(item);
                            }}
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          ask(questionInput);
                        }}
                      >
                        <label htmlFor="ai-tutor-question">
                          Что осталось непонятным?
                        </label>
                        <div>
                          <input
                            id="ai-tutor-question"
                            value={questionInput}
                            onChange={(event) => {
                              setQuestionInput(event.target.value);
                            }}
                            placeholder="Напиши вопрос"
                          />
                          <Button
                            type="submit"
                            disabled={!questionInput.trim()}
                          >
                            Спросить
                          </Button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <div className="ai-tutor-upgrade">
                      <LockKeyhole size={18} aria-hidden="true" />
                      <strong>Вопросы помощнику — по подписке</strong>
                      <p>
                        Оформи подписку, чтобы спросить о любом шаге решения.
                      </p>
                      <Button
                        onClick={(event) => {
                          requestSubscription(event.currentTarget);
                        }}
                      >
                        Оформить подписку
                      </Button>
                    </div>
                  )}
                </div>
                <div className="ai-tutor-board">
                  <h3>{currentStep.title}</h3>
                  {lessonId === 'algebra' ? (
                    <AlgebraBoard
                      step={progress.step}
                      simple={reply === lesson.questions['Объясни проще']}
                      replay={replay}
                    />
                  ) : (
                    <ReadingBoard step={progress.step} replay={replay} />
                  )}
                  {lessonId === 'algebra' && progress.step === 3 && (
                    <fieldset className="ai-tutor-choice">
                      <legend>Чему равно 3(x + 1/x)?</legend>
                      {(['3', '9'] as const).map((answer) => (
                        <button
                          type="button"
                          key={answer}
                          aria-pressed={progress.baseAnswer === answer}
                          onClick={() => {
                            commit({ ...progress, baseAnswer: answer });
                            setReply(
                              answer === '9'
                                ? 'Верно: x + 1/x = 3, поэтому 3 · 3 = 9.'
                                : 'В выражении есть множитель 3. Подставь известную сумму и умножь 3 на 3.',
                            );
                          }}
                        >
                          {answer}
                        </button>
                      ))}
                    </fieldset>
                  )}
                  {progress.step === lesson.steps.length - 1 && (
                    <div className="ai-tutor-practice">
                      <h4>Попробуй сам</h4>
                      <p>{lesson.practice.prompt}</p>
                      {lesson.practice.formula && (
                        <div className="ai-practice-formula">
                          <MathExpression
                            value={lesson.practice.formula}
                            format="latex"
                          />
                        </div>
                      )}
                      <div>
                        {lesson.practice.options.map((option) => (
                          <button
                            type="button"
                            key={option}
                            aria-pressed={progress.practiceAnswer === option}
                            onClick={() => {
                              commit({
                                ...progress,
                                practiceAnswer: option,
                                completed: option === lesson.practice.answer,
                              });
                              setReply(
                                option === lesson.practice.answer
                                  ? 'Верно! Ты вычел смешанные слагаемые.'
                                  : lesson.practice.hint,
                              );
                            }}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                      {progress.practiceAnswer && (
                        <p role="status">
                          {progress.completed
                            ? lesson.practice.solution
                            : lesson.practice.hint}
                        </p>
                      )}
                      {!progress.completed && (
                        <button
                          type="button"
                          onClick={() => {
                            setReply(lesson.practice.solution);
                          }}
                        >
                          Показать решение
                        </button>
                      )}
                    </div>
                  )}
                  <div className="ai-tutor-controls">
                    <Button
                      variant="outline"
                      disabled={progress.step === 0}
                      onClick={() => {
                        commit({ ...progress, step: progress.step - 1 });
                      }}
                    >
                      <ArrowLeft size={15} /> Назад
                    </Button>
                    <Button
                      variant="outline"
                      disabled={
                        progress.step === lesson.steps.length - 1 ||
                        (lessonId === 'algebra' &&
                          progress.step === 3 &&
                          progress.baseAnswer !== '9')
                      }
                      onClick={() => {
                        commit({ ...progress, step: progress.step + 1 });
                      }}
                    >
                      Дальше <ArrowRight size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setReplay((current) => current + 1);
                      }}
                    >
                      <RotateCcw size={15} /> Повторить анимацию
                    </Button>
                  </div>
                  {progress.completed && (
                    <div className="ai-tutor-finish">
                      <h4>Продолжим с другими заданиями?</h4>
                      <p>
                        Разбирай ошибки, задавай вопросы и тренируйся на похожих
                        заданиях.
                      </p>
                      <div
                        className="ai-tutor-next-preview"
                        aria-label="Возможности полной подготовки"
                      >
                        <div>
                          <strong>Другие задания</strong>
                          <span>Разбор выбранных вопросов из пробника</span>
                        </div>
                        <div>
                          <strong>Иной способ</strong>
                          <span>Дополнительное объяснение сложного шага</span>
                        </div>
                        <div>
                          <strong>План практики</strong>
                          <span>Похожие упражнения по темам</span>
                        </div>
                      </div>
                      <Button
                        onClick={(event) => {
                          requestSubscription(event.currentTarget);
                        }}
                      >
                        Продолжить ИИ-подготовку
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setOpen(false);
                        }}
                      >
                        Вернуться к результатам
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
            {storageError && (
              <p role="alert">
                Прогресс не удалось сохранить на этом устройстве.
              </p>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
