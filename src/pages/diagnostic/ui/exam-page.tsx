import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate } from '@tanstack/react-router';
import { useStore } from 'zustand';
import { ArrowLeft, ArrowRight, Clock3 } from 'lucide-react';
import {
  diagnosticApi,
  diagnosticError,
  type DiagnosticSnapshot,
} from '@/entities/diagnostic';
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
import './diagnostic.css';

function Workspace({
  id,
  controller,
}: {
  id: string;
  controller: DiagnosticController;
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
  const list = questions.data?.questions ?? [];
  const index = Math.max(
    0,
    list.findIndex((question) => question.id === local.journal.questionId),
  );
  const question = list[index];
  const passage = questions.data?.passages.find(
    (item) => item.id === question?.passage_id,
  );
  const answered = list.filter((item) => local.journal.answers[item.id]).length;
  const disabled =
    Boolean(local.journal.operation) ||
    local.busy ||
    remaining === 0 ||
    local.status === 'error';
  async function complete(sectionOnly: boolean) {
    try {
      await controller.complete(
        sectionOnly ? (sectionId ?? undefined) : undefined,
        list.map((item) => item.id),
      );
      await refresh();
    } catch {
      /* Controller exposes the failure and retains its durable journal. */
    }
  }
  return (
    <div className="diagnostic diagnostic-exam">
      <div className="diagnostic-exam-top">
        <Link to="/probniki" className="diagnostic-back">
          <ArrowLeft size={18} />К пробникам
        </Link>
        <span>{getVariantName(snapshot.variant)}</span>
        <span
          className="diagnostic-clock"
          role="timer"
          aria-label="Осталось в разделе"
        >
          <Clock3 size={18} />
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
          <h1>{title}</h1>
          <p>
            Раздел{' '}
            {(exam?.sections.findIndex((item) => item.id === sectionId) ?? 0) +
              1}{' '}
            из {exam?.sections.length ?? 5} · {answered} из {list.length}{' '}
            отвечено
          </p>
        </div>
        <span className="diagnostic-save" role="status">
          {
            {
              saved: 'Ответы сохранены',
              saving: 'Сохраняем…',
              offline: 'Ожидает подключения',
              error: 'Не сохранено',
            }[local.status]
          }
        </span>
      </div>
      {local.error && (
        <Alert variant="error" title="Проверьте сохранение" role="alert">
          {local.error}
          <Button
            variant="outline"
            loading={refreshing}
            onClick={() => void refresh()}
          >
            Сверить с сервером
          </Button>
        </Alert>
      )}
      {local.journal.operation && (
        <Alert variant="warning" title="Подтверждаем завершение">
          Ответы временно недоступны для изменения. Повторите завершение —
          сохранённый запрос будет отправлен ещё раз.
          <Button
            loading={local.busy}
            onClick={() =>
              void complete(Boolean(local.journal.operation?.sectionId))
            }
          >
            Повторить завершение
          </Button>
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
                className="diagnostic-passage"
                aria-label="Текст для чтения"
              >
                <h2>{passage.title}</h2>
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
                        <h3>{block.title ?? `Текст ${i === 0 ? 'А' : 'Б'}`}</h3>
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
            <section className="diagnostic-question" aria-label="Задание">
              <h2>
                Вопрос {index + 1} из {list.length}
              </h2>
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
              <fieldset className="diagnostic-answers" disabled={disabled}>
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
                  disabled={index === 0 || local.busy}
                  onClick={() => {
                    controller.navigate(list[index - 1]?.id ?? question.id);
                  }}
                >
                  <ArrowLeft size={17} />
                  Назад
                </Button>
                <Button
                  disabled={index === list.length - 1 || local.busy}
                  onClick={() => {
                    controller.navigate(list[index + 1]?.id ?? question.id);
                  }}
                >
                  Дальше
                  <ArrowRight size={17} />
                </Button>
              </div>
            </section>
          </div>
          <nav className="diagnostic-question-map" aria-label="Вопросы раздела">
            {list.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Вопрос ${String(i + 1)}${local.journal.answers[item.id] ? ', отвечен' : ''}`}
                aria-current={i === index ? 'step' : undefined}
                data-answered={Boolean(local.journal.answers[item.id])}
                disabled={local.busy}
                onClick={() => {
                  controller.navigate(item.id);
                }}
              >
                {i + 1}
              </button>
            ))}
          </nav>
          <footer className="diagnostic-exam-actions">
            <p>Ответ можно изменить до закрытия раздела.</p>
            <div>
              <ConfirmDialog
                disabled={disabled || local.status !== 'saved'}
                trigger="Завершить пробник"
                title="Завершить пробник?"
                description="Неотвеченные вопросы будут пропущены. Продолжить эту попытку после завершения нельзя."
                confirmLabel="Завершить и увидеть результат"
                cancelLabel="Вернуться к вопросам"
                onConfirm={() => void complete(false)}
              />
              <Button
                disabled={
                  disabled ||
                  local.status !== 'saved' ||
                  answered !== list.length
                }
                loading={local.busy}
                onClick={() => void complete(true)}
              >
                Завершить раздел
              </Button>
            </div>
          </footer>
        </>
      ) : (
        <ErrorState
          error="В этом разделе нет доступных заданий."
          onRetry={() => void questions.refetch()}
        />
      )}
    </div>
  );
}

export function DiagnosticExamPage({ attemptId }: { attemptId: string }) {
  const engine = useDiagnostic(attemptId);
  return (
    <main className="diagnostic-exam-shell" id="main">
      {engine.error ? (
        <ErrorState
          error={engine.error}
          recovery={<Link to="/probniki">К пробникам</Link>}
          onRetry={() => {
            location.reload();
          }}
        />
      ) : !engine.controller ? (
        <LoadingState text="Восстанавливаем ответы…" />
      ) : (
        <Workspace id={attemptId} controller={engine.controller} />
      )}
    </main>
  );
}
