import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock3,
  Volume2,
  VolumeX,
  Check,
  X,
  Play,
  BookOpen,
} from 'lucide-react';
import {
  checkPlanAnswer,
  useSubmitPlanTask,
  type PlanTask,
} from '@/entities/study-plan';
import { ApiError } from '@/shared/api';
import { useFeedbackSounds } from '@/shared/lib/audio';
import {
  Button,
  AnswerFeedback,
  MathText,
  preloadMath,
  TextField,
  VideoPlayer,
} from '@/shared/ui';
import { PlanDialog } from './plan-dialog';
import { SaveButton } from '@/features/save-item';
import { ReportItem } from '@/features/report-item';
import { PlanIcon, PlanTraveler } from './plan-art';
import { PlanTheory } from './plan-theory';

type Feedback = { correct: boolean; explanation: string };
export function PlanActivity({
  task,
  skipEntry,
  revision,
  topicTitle,
  nextTask,
  onNext,
  onClose,
  onStarted,
}: {
  task: PlanTask;
  skipEntry: boolean;
  revision: number;
  topicTitle: string;
  nextTask: PlanTask | undefined;
  onNext: (task: PlanTask) => void;
  onClose: () => void;
  onStarted?: () => void;
}) {
  const [started, setStarted] = useState(skipEntry);
  const [theoryMode, setTheoryMode] = useState<'interactive' | 'video'>(
    'interactive',
  );
  const [videoWatched, setVideoWatched] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Feedback>();
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [exit, setExit] = useState(false);
  const mutation = useSubmitPlanTask();
  const sounds = useFeedbackSounds();
  const controller = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const focusRef = useRef<HTMLDivElement>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (started) focusRef.current?.focus();
  }, [started, step, feedback, exit, mutation.isSuccess]);
  const isMath = task.subject === 'Математика';
  useEffect(() => {
    if (isMath) void preloadMath().catch(() => {});
  }, [isMath]);
  const text = (value: string) => (isMath ? <MathText text={value} /> : value);
  const complete = mutation.data?.complete === true;
  const theory = task.kind === 'theory';
  const videoMode = theory && Boolean(task.video) && theoryMode === 'video';
  const total = theory
    ? Math.max(1, task.theory.length)
    : task.questions.length;
  const question = task.questions[step];
  const slide = task.theory[step];
  const pending = checking || mutation.isPending;
  async function check() {
    if (busy.current || !question || !answers[question.id]?.trim()) return;
    busy.current = true;
    sounds.prepare();
    setChecking(true);
    setCheckError(false);
    const abort = new AbortController();
    controller.current = abort;
    try {
      const result = await checkPlanAnswer(
        {
          taskId: task.id,
          questionId: question.id,
          answer: answers[question.id]?.trim() ?? '',
        },
        abort.signal,
      );
      setFeedback(result);
      sounds.play(result.correct ? 'success' : 'mistake');
    } catch {
      if (!abort.signal.aborted) setCheckError(true);
    } finally {
      busy.current = false;
      if (!abort.signal.aborted) setChecking(false);
    }
  }
  async function finish() {
    if (busy.current) return;
    busy.current = true;
    sounds.prepare();
    try {
      const result = await mutation.mutateAsync({
        taskId: task.id,
        revision,
        answers: Object.fromEntries(
          Object.entries(answers).map(([id, value]) => [id, value.trim()]),
        ),
      });
      sounds.play(result.complete ? 'complete' : 'mistake');
    } catch {
      /* Preserve the current step and answers until a durable ACK. */
    } finally {
      busy.current = false;
    }
  }
  function advance() {
    setStep(step + 1);
    setFeedback(undefined);
    setCheckError(false);
  }
  const error = mutation.isError || checkError;
  return (
    <PlanDialog
      toolbar={<SaveButton kind="plan_task" id={task.id} />}
      title={topicTitle}
      description={started ? task.title : 'Теория, практика и понятный разбор'}
      immersive={started}
      onClose={() => {
        if (pending) return;
        if (started && !complete) setExit(true);
        else onClose();
      }}
    >
      {!started ? (
        <div className="plan-start">
          <div className="plan-start__art">
            <PlanTraveler />
          </div>
          <h3>{task.title}</h3>
          {task.reason && <p>{task.reason}</p>}
          <p>
            <Clock3 size={17} /> {task.minutes} мин <span>·</span>{' '}
            {theory
              ? `${String(total)} шага теории`
              : `${String(total)} вопроса`}
          </p>
          <div className="plan-start__route">
            <span>
              <PlanIcon name="theory" />
              Разобраться
            </span>
            <ArrowRight size={16} />
            <span>
              <PlanIcon name="exercise" />
              Попробовать
            </span>
            <ArrowRight size={16} />
            <span>
              <PlanIcon name="flag" />
              Закрепить
            </span>
          </div>
          <Button
            fullWidth
            onClick={() => {
              sounds.prepare();
              setStarted(true);
              onStarted?.();
            }}
          >
            {theory ? 'Начать изучение' : 'Начать практику'}
            <ArrowRight size={18} />
          </Button>
          {theory && task.video && (
            <Button
              variant="outline"
              fullWidth
              onClick={() => {
                setTheoryMode('video');
                setStarted(true);
                onStarted?.();
              }}
            >
              <Play size={18} /> Смотреть видеоурок
            </Button>
          )}
        </div>
      ) : (
        <div className="plan-learning">
          <div className="plan-learning__top">
            <span>
              {videoMode
                ? 'Видеоурок'
                : theory
                  ? 'Теория'
                  : task.kind === 'quiz'
                    ? 'Проверка'
                    : 'Практика'}{' '}
              {videoMode
                ? ` · ${String(Math.round(videoProgress * 100))}%`
                : ` · ${String(complete ? total : step + 1)} / ${String(total)}`}
            </span>
            <div
              className="plan-learning__progress"
              role="progressbar"
              aria-label="Прогресс задания"
              aria-valuemin={0}
              aria-valuemax={videoMode ? 100 : total}
              aria-valuenow={
                videoMode
                  ? Math.round(videoProgress * 100)
                  : complete
                    ? total
                    : step
              }
            >
              <span
                style={{
                  transform: `scaleX(${String(complete ? 1 : videoMode ? videoProgress : step / total)})`,
                }}
              />
            </div>
            <div className="plan-learning__tools">
              {question && !theory && !complete && (
                <SaveButton kind="plan_question" id={question.id} />
              )}
              <button
                className="plan-icon-button"
                onClick={sounds.toggle}
                aria-label={sounds.enabled ? 'Выключить звук' : 'Включить звук'}
                aria-pressed={sounds.enabled}
              >
                {sounds.enabled ? <Volume2 size={21} /> : <VolumeX size={21} />}
              </button>
            </div>
          </div>
          <div className="plan-learning__content" ref={focusRef} tabIndex={-1}>
            {exit && (
              <div className="plan-learning__ending">
                <PlanIcon name="flag" size={76} />
                <h2>Вернуться к плану?</h2>
                <p>
                  Завершённые задания останутся в плане. Ответы в текущем
                  задании придётся выбрать заново.
                </p>
                <Button
                  onClick={() => {
                    setExit(false);
                  }}
                >
                  Продолжить обучение
                </Button>
                <Button variant="outline" onClick={onClose}>
                  Выйти к плану
                </Button>
              </div>
            )}
            {complete ? (
              <div className="plan-learning__ending" role="status">
                <div className="plan-learning__celebrate">
                  <PlanIcon name="crown" size={92} animated />
                </div>
                <h2>
                  {theory
                    ? 'Теперь попробуем на практике'
                    : 'Готово! Ещё один шаг вперёд'}
                </h2>
                <p>
                  {theory
                    ? 'Вы разобрались с теорией. Примените её в следующем задании.'
                    : 'Задание выполнено. Результат уже в вашем плане.'}
                </p>
                {task.firstTry && (
                  <p>
                    С первого раза — {task.firstTry.correct} из{' '}
                    {task.firstTry.total}
                  </p>
                )}
                {nextTask && (
                  <Button
                    onClick={() => {
                      onNext(nextTask);
                    }}
                  >
                    {nextTask.kind === 'theory'
                      ? 'К следующему шагу'
                      : nextTask.kind === 'quiz'
                        ? 'Перейти к проверке'
                        : 'Перейти к практике'}
                    <ArrowRight size={18} />
                  </Button>
                )}
                <Button
                  variant={nextTask ? 'outline' : 'default'}
                  onClick={onClose}
                >
                  Вернуться к плану
                </Button>
              </div>
            ) : (
              <div className="plan-learning__step" key={step} hidden={exit}>
                {theory && task.video && (
                  <div
                    className="plan-learning__formats"
                    role="group"
                    aria-label="Формат теории"
                  >
                    <button
                      aria-pressed={!videoMode}
                      onClick={() => {
                        setTheoryMode('interactive');
                      }}
                    >
                      <BookOpen size={17} />
                      Интерактивно
                    </button>
                    <button
                      aria-pressed={videoMode}
                      onClick={() => {
                        setTheoryMode('video');
                      }}
                    >
                      <Play size={17} />
                      Видео
                    </button>
                  </div>
                )}
                {theory && task.video && (
                  <div className="plan-learning__video" hidden={!videoMode}>
                    <h2>{task.video.title}</h2>
                    <VideoPlayer
                      {...task.video}
                      inactive={!videoMode || exit}
                      onEnded={() => {
                        setVideoWatched(true);
                      }}
                      onProgress={setVideoProgress}
                    />
                  </div>
                )}
                <div hidden={videoMode}>
                  {theory ? (
                    slide ? (
                      <PlanTheory step={slide} />
                    ) : (
                      <div className="plan-theory-copy">
                        <h2>{task.title}</h2>
                        <p>{text(task.body)}</p>
                      </div>
                    )
                  ) : (
                    question && (
                      <div className="plan-practice">
                        {!isMath && (
                          <div className="plan-practice__context">
                            <PlanIcon name={task.kind} size={42} />
                            <p>{text(task.body)}</p>
                          </div>
                        )}
                        {isMath && (
                          <h2
                            id="plan-question"
                            className="plan-practice__question"
                          >
                            {text(question.prompt)}
                          </h2>
                        )}
                        <fieldset
                          aria-labelledby={isMath ? 'plan-question' : undefined}
                          disabled={pending || Boolean(feedback)}
                        >
                          {!isMath && <legend>{text(question.prompt)}</legend>}
                          {question.kind === 'input' && (
                            <TextField
                              label="Ваш ответ"
                              value={answers[question.id] ?? ''}
                              onChange={(event) => {
                                setAnswers({
                                  ...answers,
                                  [question.id]: event.target.value.trimStart(),
                                });
                              }}
                            />
                          )}
                          {question.options.map((option) => (
                            <label
                              key={option.id}
                              data-answer-result={
                                feedback && answers[question.id] === option.id
                                  ? feedback.correct
                                    ? 'correct'
                                    : 'incorrect'
                                  : undefined
                              }
                              className={`answer-feedback-option plan-learning-answer ${answers[question.id] === option.id ? 'is-selected' : ''} ${feedback && answers[question.id] === option.id ? (feedback.correct ? 'is-correct' : 'is-mistake') : ''}`}
                            >
                              <input
                                type="radio"
                                name={question.id}
                                aria-label={option.text}
                                checked={answers[question.id] === option.id}
                                onChange={() => {
                                  setAnswers({
                                    ...answers,
                                    [question.id]: option.id,
                                  });
                                }}
                              />
                              {feedback &&
                                answers[question.id] === option.id && (
                                  <span
                                    className="plan-learning-answer__result"
                                    aria-hidden="true"
                                  >
                                    {feedback.correct ? (
                                      <Check size={20} />
                                    ) : (
                                      <X size={20} />
                                    )}
                                  </span>
                                )}
                              <span>{text(option.text)}</span>
                            </label>
                          ))}
                        </fieldset>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
          {!exit && !complete && (
            <footer
              data-answer-result={
                feedback
                  ? feedback.correct
                    ? 'correct'
                    : 'incorrect'
                  : undefined
              }
              className={`answer-feedback-surface plan-learning__footer ${feedback ? (feedback.correct ? 'is-correct' : 'is-mistake') : ''}`}
            >
              <div className="plan-learning__feedback" aria-live="polite">
                {videoMode && !error && (
                  <p>
                    {videoWatched
                      ? 'Видео завершено. Можно перейти к практике.'
                      : 'Посмотрите видео или выберите интерактивную теорию.'}
                  </p>
                )}
                {feedback && (
                  <AnswerFeedback
                    correct={feedback.correct}
                    description={text(feedback.explanation)}
                  />
                )}
                {feedback && question && <ReportItem itemId={question.id} />}
                {error && (
                  <p role="alert">
                    {mutation.error instanceof ApiError &&
                    mutation.error.status === 409
                      ? 'План обновился в другой вкладке. Попробуйте сохранить ещё раз.'
                      : checkError
                        ? 'Не удалось проверить ответ. Попробуйте ещё раз.'
                        : 'Не удалось сохранить результат. Проверьте соединение и попробуйте ещё раз.'}
                  </p>
                )}
              </div>
              <div className="plan-learning__buttons">
                {theory && !videoMode && step > 0 && (
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      setStep(step - 1);
                    }}
                  >
                    Назад
                  </Button>
                )}
                {theory ? (
                  <Button
                    disabled={videoMode && !videoWatched}
                    loading={mutation.isPending}
                    loadingLabel="Сохраняем…"
                    onClick={() => {
                      if (!videoMode && step < total - 1) advance();
                      else void finish();
                    }}
                  >
                    {!videoMode && step < total - 1
                      ? 'Далее'
                      : 'Завершить теорию'}
                    <ArrowRight size={18} />
                  </Button>
                ) : !feedback ? (
                  <Button
                    disabled={!question || !answers[question.id]?.trim()}
                    loading={checking}
                    loadingLabel="Проверяем…"
                    onClick={() => void check()}
                  >
                    Проверить ответ
                  </Button>
                ) : !feedback.correct ? (
                  <Button
                    onClick={() => {
                      setFeedback(undefined);
                      sounds.prepare();
                      sounds.play('review');
                    }}
                  >
                    Попробовать ещё раз
                  </Button>
                ) : (
                  <Button
                    loading={mutation.isPending}
                    loadingLabel="Сохраняем…"
                    onClick={() => {
                      if (step < total - 1) advance();
                      else void finish();
                    }}
                  >
                    {step < total - 1 ? 'Далее' : 'Завершить задание'}
                    <ArrowRight size={18} />
                  </Button>
                )}
              </div>
            </footer>
          )}
        </div>
      )}
    </PlanDialog>
  );
}
