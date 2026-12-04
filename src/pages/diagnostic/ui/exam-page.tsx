import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate } from '@tanstack/react-router';
import { useStore } from 'zustand';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock3,
} from 'lucide-react';
import {
  diagnosticApi,
  diagnosticError,
  type DiagnosticSnapshot,
} from '@/entities/diagnostic';
import { sessionOptions } from '@/entities/session';
import { useDiagnostic } from '../model/use-diagnostic';
import type { DiagnosticController } from '../model/controller';
import {
  Alert,
  AnswerOption,
  Button,
  ConfirmDialog,
  ErrorState,
  LoadingState,
  Progress,
} from '@/shared/ui';
import { metadataOptions, getVariantName } from '../model/queries';
import { QuestionText } from './question-text';
import { DiagnosticTransitionScreen } from './transition-screen';
import './diagnostic.css';
import { optionsGridClass } from '@/shared/lib/options-grid';

function Workspace({
  id,
  controller,
  catalogPath,
}: {
  id: string;
  controller: DiagnosticController;
  catalogPath: '/probniki' | '/ort';
}) {
  const client = useQueryClient();
  const local = useStore(controller.store);
  const metadata = useQuery(metadataOptions());
  const remote = useQuery<{ snapshot: DiagnosticSnapshot; receivedAt: number }>(
    {
      queryKey: ['diagnostic', id, 'snapshot'],
      queryFn: async ({ signal }) => ({
        snapshot: await diagnosticApi.snapshot(id, signal),
        receivedAt: performance.now(),
      }),
      enabled: false,
    },
  );
  const snapshot = remote.data?.snapshot;
  const sectionId = snapshot?.current_section_id;
  const questions = useQuery({
    queryKey: ['diagnostic', id, 'questions', sectionId],
    queryFn: ({ signal }) =>
      diagnosticApi.questions(id, sectionId ?? '', signal),
    enabled: Boolean(sectionId) && snapshot?.status === 'in_progress',
    staleTime: Infinity,
    gcTime: 3_600_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [now, setNow] = useState(() => performance.now());
  const [refreshing, setRefreshing] = useState(false);
  const [transitionMode, setTransitionMode] = useState<
    'section' | 'result' | null
  >(null);
  const [presentedSectionId, setPresentedSectionId] = useState(sectionId);
  const automaticTransition = Boolean(
    presentedSectionId && sectionId && presentedSectionId !== sectionId,
  );
  const transitionActive = transitionMode !== null || automaticTransition;
  const [navigating, setNavigating] = useState(false);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const questionRef = useRef<HTMLElement>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const passageRef = useRef<HTMLElement>(null);
  const navigationAnimation = useRef<Animation | null>(null);
  const resetQuestionScroll = useRef(false);
  const wasTransitioning = useRef(false);
  const list = questions.data?.questions ?? [];
  const index = Math.max(
    0,
    list.findIndex((question) => question.id === local.journal.questionId),
  );
  const question = list[index];
  useEffect(() => {
    if (!sectionId || presentedSectionId === sectionId || questions.isPending)
      return;
    const timer = window.setTimeout(
      () => {
        setPresentedSectionId(sectionId);
      },
      presentedSectionId && !questions.isError && !local.error ? 600 : 0,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [
    sectionId,
    presentedSectionId,
    questions.isPending,
    questions.isError,
    local.error,
  ]);
  useEffect(() => {
    if (wasTransitioning.current && !transitionActive) {
      headingRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    wasTransitioning.current = transitionActive;
  }, [transitionActive]);
  useLayoutEffect(() => {
    if (!resetQuestionScroll.current) return;
    resetQuestionScroll.current = false;
    passageRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    questionHeadingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [question?.id]);
  useEffect(
    () => () => {
      navigationAnimation.current?.cancel();
      navigationAnimation.current = null;
    },
    [],
  );
  async function navigateQuestion(questionId: string) {
    if (
      questionId === question?.id ||
      navigationAnimation.current ||
      local.busy
    )
      return;
    const backwards = list.findIndex((item) => item.id === questionId) < index;
    setDirection(backwards ? 'backward' : 'forward');
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const element = questionRef.current;
    if (element && !reduced) {
      setNavigating(true);
      const animation = element.animate(
        [
          { opacity: 1, transform: 'translateX(0)' },
          {
            opacity: 0,
            transform: backwards ? 'translateX(12px)' : 'translateX(-12px)',
          },
        ],
        { duration: 100, easing: 'ease-in', fill: 'forwards' },
      );
      navigationAnimation.current = animation;
      await animation.finished.catch(() => undefined);
      if (navigationAnimation.current !== animation) return;
      animation.cancel();
      navigationAnimation.current = null;
    }
    resetQuestionScroll.current = true;
    controller.navigate(questionId);
    setNavigating(false);
  }
  function scrollToReading(target: HTMLElement | null) {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({
      behavior: reduced ? 'instant' : 'smooth',
      block: 'start',
    });
  }
  const section = snapshot?.sections.find((item) => item.id === sectionId);
  const remaining =
    section?.deadline_at && remote.data
      ? Math.max(
          0,
          Math.ceil(
            (Date.parse(section.deadline_at) -
              Date.parse(snapshot?.server_now ?? '') -
              Math.max(0, now - remote.data.receivedAt)) /
              1000,
          ),
        )
      : 0;
  const lastMinute = remaining > 0 && remaining <= 60;
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(performance.now());
    }, 500);
    return () => {
      clearInterval(timer);
    };
  }, []);
  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const next = await controller.retry();
      if (next)
        client.setQueryData(['diagnostic', id, 'snapshot'], {
          snapshot: next,
          receivedAt: performance.now(),
        });
      return next;
    } catch (error) {
      controller.store.setState({ error: diagnosticError(error) });
    } finally {
      setRefreshing(false);
    }
  }
  useEffect(() => {
    if (remaining !== 0 || snapshot?.status !== 'in_progress') return;
    const timer = setTimeout(() => {
      void controller
        .refresh()
        .then((next) => {
          if (next)
            client.setQueryData(['diagnostic', id, 'snapshot'], {
              snapshot: next,
              receivedAt: performance.now(),
            });
        })
        .catch((error: unknown) => {
          controller.store.setState({ error: diagnosticError(error) });
        });
    }, 600);
    return () => {
      clearTimeout(timer);
    };
  }, [
    remaining,
    snapshot?.server_now,
    snapshot?.status,
    client,
    controller,
    id,
  ]);
  if (snapshot && snapshot.status !== 'in_progress')
    return (
      <Navigate
        to="/ort/result/$attemptId"
        params={{ attemptId: id }}
        replace
      />
    );
  if (!snapshot || metadata.isPending)
    return <LoadingState text="Восстанавливаем пробник…" />;
  const exam = metadata.data?.items.find(
    (item) =>
      item.variant === snapshot.variant || item.exam_id === snapshot.exam_id,
  );
  const title =
    exam?.sections.find((item) => item.id === sectionId)?.title ??
    'Раздел пробника';
  const nextQuestion = list[index + 1];
  const passage = questions.data?.passages.find(
    (item) => item.id === question?.passage_id,
  );
  const answered = list.filter((item) => local.journal.answers[item.id]).length;
  const disabled =
    Boolean(local.journal.operation) ||
    navigating ||
    local.busy ||
    remaining === 0 ||
    local.status === 'error';
  async function complete(sectionOnly: boolean) {
    if (transitionMode) return;
    const finalSection =
      snapshot?.sections[snapshot.sections.length - 1]?.id === sectionId;
    const animation = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 600);
    });
    setTransitionMode(!sectionOnly || finalSection ? 'result' : 'section');
    try {
      await controller.complete(
        sectionOnly ? (sectionId ?? undefined) : undefined,
        list.map((item) => item.id),
      );
      const next = await refresh();
      if (
        sectionOnly &&
        next?.status === 'in_progress' &&
        next.current_section_id
      ) {
        const nextSectionId = next.current_section_id;
        await client.query({
          queryKey: ['diagnostic', id, 'questions', nextSectionId],
          queryFn: ({ signal }) =>
            diagnosticApi.questions(id, nextSectionId, signal),
          staleTime: Infinity,
          retry: false,
        });
      }
    } catch {
      /* Controller exposes the failure and retains its durable journal. */
    } finally {
      await animation;
      setTransitionMode(null);
    }
  }
  return (
    <>
      <DiagnosticTransitionScreen
        active={transitionActive}
        result={transitionMode === 'result'}
      />
      <div
        className="diagnostic diagnostic-exam"
        inert={transitionActive}
        aria-hidden={transitionActive}
      >
        <div className="diagnostic-exam-top">
          <Link to={catalogPath} className="diagnostic-back">
            <ArrowLeft size={18} />К пробникам
          </Link>
          <span>{getVariantName(snapshot.variant)}</span>
          <span
            className="diagnostic-clock"
            data-urgent={lastMinute}
            role="timer"
            aria-label={
              lastMinute ? 'Последняя минута раздела' : 'Осталось в разделе'
            }
          >
            <Clock3 size={18} aria-hidden="true" />
            {String(Math.floor(remaining / 60)).padStart(2, '0')}:
            {String(remaining % 60).padStart(2, '0')}
          </span>
        </div>
        {exam && (
          <Progress
            value={
              Object.keys(local.journal.answers).filter(
                (questionId) =>
                  !local.journal.pending.some(
                    (item) =>
                      item.questionId === questionId &&
                      item.answer.sequence === 1,
                  ),
              ).length
            }
            max={exam.question_count}
            label="Сохранённые ответы"
          />
        )}
        <div className="diagnostic-exam-heading">
          <div>
            <h1 ref={headingRef} tabIndex={-1}>
              {title}
            </h1>
            <p>
              Раздел{' '}
              {(exam?.sections.findIndex((item) => item.id === sectionId) ??
                0) + 1}{' '}
              из {exam?.sections.length ?? 5} · {answered} из {list.length}{' '}
              отвечено
            </p>
          </div>
          <span className="diagnostic-save" role="status">
            {
              {
                saved: 'Ответы сохранены',
                saving: 'Сохраняем…',
                offline: 'Ответы на устройстве · ждём сеть',
                error: 'Не сохранено',
              }[local.status]
            }
          </span>
        </div>
        {local.status === 'offline' && !local.journal.operation && (
          <Alert variant="warning" title="Связь прервалась" role="status">
            Продолжайте отвечать в этом разделе. Ответы записаны на устройстве и
            будут отправлены при подключении. Таймер продолжает идти; сервер
            принимает ответы до конца раздела.
            <Button
              variant="outline"
              loading={refreshing}
              onClick={() => void refresh()}
            >
              Проверить соединение
            </Button>
          </Alert>
        )}
        {(local.error ||
          (local.journal.operation && !local.busy && !transitionActive)) && (
          <Alert
            variant="error"
            title={
              local.journal.operation
                ? 'Завершение не подтверждено'
                : 'Проверьте сохранение'
            }
            role="alert"
          >
            {local.error ?? 'Проверьте соединение и повторите завершение.'}
            {local.journal.operation ? (
              <Button
                loading={local.busy}
                onClick={() =>
                  void complete(Boolean(local.journal.operation?.sectionId))
                }
              >
                Повторить завершение
              </Button>
            ) : (
              <Button
                variant="outline"
                loading={refreshing}
                onClick={() => void refresh()}
              >
                Сверить с сервером
              </Button>
            )}
          </Alert>
        )}
        {local.journal.expiredCount > 0 && (
          <Alert variant="warning" title="Часть ответов не вошла в результат">
            Не удалось отправить {local.journal.expiredCount} изменений до
            закрытия раздела. Сервер учитывает только принятые ответы.
          </Alert>
        )}
        {remaining === 0 && (
          <Alert variant="info" title="Время раздела закончилось">
            Проверяем следующий раздел на сервере. При отсутствии сети дождитесь
            подключения.
            <Button
              variant="outline"
              loading={refreshing}
              onClick={() => void refresh()}
            >
              Обновить попытку
            </Button>
          </Alert>
        )}
        {questions.isError ? (
          <ErrorState
            error={questions.error}
            onRetry={() => void questions.refetch()}
          />
        ) : questions.isPending ? (
          <LoadingState text="Загружаем задания раздела…" />
        ) : question ? (
          <>
            <div
              className={`diagnostic-question-layout${passage ? ' diagnostic-question-layout--reading' : ''}`}
            >
              {passage && (
                <article
                  ref={passageRef}
                  className="diagnostic-passage"
                  aria-label="Текст для чтения"
                  tabIndex={-1}
                >
                  <div className="diagnostic-reading-heading">
                    <h2>{passage.title}</h2>
                    <Button
                      variant="outline"
                      className="diagnostic-reading-jump"
                      onClick={() => {
                        scrollToReading(questionHeadingRef.current);
                      }}
                    >
                      К вопросу <ArrowDown size={16} aria-hidden="true" />
                    </Button>
                  </div>
                  {passage.paragraphs?.map((text, i) => (
                    <p key={i}>
                      <QuestionText text={text} />
                    </p>
                  ))}
                  {[
                    passage.textA ?? passage.text_a,
                    passage.textB ?? passage.text_b,
                  ].map(
                    (block, i) =>
                      block && (
                        <section key={i}>
                          <h3>
                            {block.title ?? `Текст ${i === 0 ? 'А' : 'Б'}`}
                          </h3>
                          {block.paragraphs.map((text, j) => (
                            <p key={j}>
                              <QuestionText text={text} />
                            </p>
                          ))}
                        </section>
                      ),
                  )}
                </article>
              )}
              <section
                key={question.id}
                ref={questionRef}
                className="diagnostic-question"
                aria-label="Задание"
                data-direction={direction}
              >
                <h2 ref={questionHeadingRef} tabIndex={-1}>
                  Вопрос {index + 1} из {list.length}
                </h2>
                {passage && (
                  <Button
                    variant="outline"
                    className="diagnostic-reading-return"
                    onClick={() => {
                      scrollToReading(passageRef.current);
                    }}
                  >
                    <BookOpen size={16} aria-hidden="true" />К тексту
                  </Button>
                )}
                <div className="diagnostic-stem">
                  <QuestionText text={question.stem} />
                </div>
                {question.condition && (
                  <p>
                    <QuestionText text={question.condition} />
                  </p>
                )}
                {question.type === 'quantitative_comparison' && (
                  <div className="diagnostic-comparison">
                    {[question.column_a, question.column_b].map((text, i) => (
                      <div key={i}>
                        <strong>Колонка {i === 0 ? 'А' : 'Б'}</strong>
                        <QuestionText text={text ?? ''} />
                      </div>
                    ))}
                  </div>
                )}
                <fieldset
                  className={`diagnostic-answers ${optionsGridClass(question.options)}`}
                  disabled={disabled}
                >
                  <legend className="sr-only">Выберите ответ</legend>
                  {question.options.map((option) => (
                    <AnswerOption
                      key={`${question.id}:${option.id}`}
                      name={question.id}
                      marker={option.id}
                      value={option.id}
                      checked={
                        local.journal.answers[question.id]?.option_id ===
                        option.id
                      }
                      onChange={() => {
                        controller.choose(
                          sectionId ?? '',
                          question.id,
                          option.id,
                        );
                      }}
                    >
                      <QuestionText text={option.text} />
                    </AnswerOption>
                  ))}
                </fieldset>
                <div className="diagnostic-question-actions">
                  <Button
                    variant="outline"
                    disabled={index === 0 || local.busy || navigating}
                    onClick={() => {
                      void navigateQuestion(list[index - 1]?.id ?? question.id);
                    }}
                  >
                    <ArrowLeft size={17} />
                    Назад
                  </Button>
                  <Button
                    disabled={
                      nextQuestion
                        ? local.busy || navigating
                        : disabled || answered !== list.length
                    }
                    loading={!nextQuestion && local.busy}
                    onClick={() => {
                      if (nextQuestion) void navigateQuestion(nextQuestion.id);
                      else void complete(true);
                    }}
                  >
                    {nextQuestion ? 'Дальше' : 'Завершить раздел'}
                    {nextQuestion && <ArrowRight size={17} />}
                  </Button>
                </div>
              </section>
            </div>
            <nav
              className="diagnostic-question-map"
              aria-label="Вопросы раздела"
            >
              {list.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Вопрос ${String(i + 1)}${local.journal.answers[item.id] ? ', отвечен' : ''}`}
                  aria-current={i === index ? 'step' : undefined}
                  data-answered={Boolean(local.journal.answers[item.id])}
                  disabled={local.busy || navigating}
                  onClick={() => {
                    void navigateQuestion(item.id);
                  }}
                >
                  {i + 1}
                </button>
              ))}
            </nav>
            <footer className="diagnostic-exam-actions">
              <p>Ответ можно изменить до закрытия раздела.</p>
              <ConfirmDialog
                disabled={disabled}
                trigger="Завершить пробник"
                title="Завершить пробник?"
                description="Неотвеченные вопросы будут пропущены. Если связь прервётся, завершение дождётся подключения. Продолжить эту попытку после завершения нельзя."
                confirmLabel="Завершить и увидеть результат"
                cancelLabel="Вернуться к вопросам"
                onConfirm={() => void complete(false)}
              />
            </footer>
          </>
        ) : (
          <ErrorState
            error="В этом разделе нет доступных заданий."
            onRetry={() => void questions.refetch()}
          />
        )}
      </div>
    </>
  );
}

export function DiagnosticExamPage({ attemptId }: { attemptId: string }) {
  const engine = useDiagnostic(attemptId);
  const session = useQuery(sessionOptions());
  const catalogPath = session.data ? '/probniki' : '/ort';
  return (
    <main className="diagnostic-exam-shell" id="main">
      {engine.error ? (
        <ErrorState
          error={engine.error}
          recovery={<Link to={catalogPath}>К пробникам</Link>}
          onRetry={engine.retry}
        />
      ) : !engine.controller ? (
        <LoadingState text="Восстанавливаем ответы…" />
      ) : (
        <Workspace
          id={attemptId}
          controller={engine.controller}
          catalogPath={catalogPath}
        />
      )}
    </main>
  );
}
