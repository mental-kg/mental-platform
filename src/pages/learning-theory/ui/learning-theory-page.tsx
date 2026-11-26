import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, ChevronRight, X } from 'lucide-react';
import {
  learnLibraryOptions,
  learnTheoryOptions,
  learnUnitOptions,
  type LearnTheoryBlock,
  type LearnQuestion,
} from '@/entities/learning-path';
import { LearnActionError, useLearnStart } from '@/features/learn-activity';
import { LearnPassageView, QuestionContent } from '@/features/learn-material';
import {
  Button,
  ErrorState,
  LoadingState,
  LessonDialog,
  LessonHeader,
  LessonChoice,
  MathText,
  VideoPlayer,
} from '@/shared/ui';
import './learning-theory.css';

const blockTitles: Record<string, string> = {
  hook: 'Подумай',
  explain: 'Разберём тему',
  example: 'Пример',
  example_faded: 'Пример',
  try: 'Попробуй',
  summary: 'Конспект',
  video: 'Видео',
};

function TheoryBlock({
  block,
  readOnly,
}: {
  block: LearnTheoryBlock;
  readOnly: boolean;
}) {
  const [revealed, setRevealed] = useState(0);
  const gradual =
    !readOnly && (block.kind === 'example' || block.kind === 'example_faded');
  const steps = gradual ? block.steps.slice(0, revealed) : block.steps;
  return (
    <section
      className="lesson-theory__copy learn-theory-block"
      data-kind={block.kind}
    >
      <h2>{blockTitles[block.kind] ?? 'Материал'}</h2>
      {block.text && (
        <p>
          <MathText text={block.text} />
        </p>
      )}
      {steps.length > 0 && (
        <ol>
          {steps.map((step, index) => (
            <li key={index}>
              <MathText text={step} />
            </li>
          ))}
        </ol>
      )}
      {gradual && revealed < block.steps.length && (
        <Button
          variant="outline"
          onClick={() => {
            setRevealed(revealed + 1);
          }}
        >
          Показать шаг <ChevronRight size={16} aria-hidden="true" />
        </Button>
      )}
      {block.kind === 'video' && block.url?.startsWith('https://') && (
        <VideoPlayer src={block.url} title="Видео к юниту" />
      )}
    </section>
  );
}

function ExampleChoices({ question }: { question: LearnQuestion }) {
  const [selected, setSelected] = useState<string>();
  if (!question.options.length) return null;
  return (
    <fieldset className="lesson-options theory-example__choices">
      <legend className="sr-only">Варианты ответа к примеру</legend>
      {question.options.map((option) => (
        <LessonChoice
          key={option.id}
          group={question.id}
          marker={option.id}
          text={option.text}
          selected={selected === option.id}
          onSelect={() => {
            setSelected(option.id);
          }}
        />
      ))}
    </fieldset>
  );
}

export function LearningTheoryPage({
  slug,
  readOnly,
}: {
  slug: string;
  readOnly: boolean;
}) {
  const start = useLearnStart();
  const detail = useQuery(learnUnitOptions(slug));
  const subject = detail.data?.subjectSlug;
  const active =
    !readOnly &&
    (detail.data?.currentStep === 'theory' ||
      detail.data?.currentStep === 'rework_theory');
  const theory = useQuery({ ...learnTheoryOptions(slug), enabled: active });
  const library = useQuery({
    ...learnLibraryOptions(subject ?? 'math'),
    enabled: Boolean(subject) && !active,
  });
  const finishedReading =
    !readOnly &&
    (detail.data?.currentStep === 'practice' ||
      detail.data?.currentStep === 'rework_practice');
  const resource = library.data?.units.find((unit) => unit.slug === slug);
  const blocks = (active ? theory.data?.blocks : resource?.theory) ?? [];
  const examples = active ? (theory.data?.examples ?? []) : [];
  const count = blocks.length + examples.length;
  const [page, setPage] = useState(0);
  const [solution, setSolution] = useState(false);
  const index = Math.min(page, Math.max(0, count - 1));
  const example = examples[index - blocks.length];
  const passage =
    example &&
    theory.data?.passages.find((p) => p.id === example.question.passageId);
  const answer =
    example?.question.options.find(
      (option) => option.id === example.correctAnswer,
    )?.text ?? example?.correctAnswer;
  const title = detail.data?.title ?? 'Теория';
  const pageHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (active) pageHeading.current?.focus({ preventScroll: true });
  }, [active, index]);
  function turn(next: number) {
    setSolution(false);
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const close =
    readOnly && subject ? (
      <Link
        className="lesson-icon-button"
        to="/library/$subject"
        params={{ subject }}
        aria-label="В библиотеку"
      >
        <X size={24} aria-hidden="true" />
      </Link>
    ) : (
      <Link
        className="lesson-icon-button"
        to="/path"
        search={subject ? { subject, unit: slug } : {}}
        aria-label="К пути"
      >
        <X size={24} aria-hidden="true" />
      </Link>
    );
  const query = active ? theory : library;
  return (
    <div className="lesson-workspace theory-workspace">
      {active && count > 0 ? (
        <LessonHeader
          close={close}
          title={title}
          status={`Материал ${String(index + 1)} из ${String(count)}`}
          progress={(100 * (index + 1)) / count}
          progressLabel="Положение в теории"
        />
      ) : (
        <header className="lesson-header">
          <div className="lesson-header__inner">
            {close}
            <span>{readOnly ? 'Библиотека' : 'Теория'}</span>
          </div>
        </header>
      )}
      <main className="lesson-main">
        <section key={active ? index : 'reading'} className="lesson-theory">
          <h1 ref={pageHeading} tabIndex={-1}>
            {title}
          </h1>
          {detail.isPending || (subject && query.isPending) ? (
            <LoadingState text="Загружаем теорию…" />
          ) : null}
          {detail.isError && (
            <ErrorState
              error={detail.error}
              onRetry={() => void detail.refetch()}
            />
          )}
          {subject && query.isError && (
            <ErrorState
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          )}
          {active ? (
            <>
              {blocks[index] && (
                <TheoryBlock block={blocks[index]} readOnly={false} />
              )}
              {example && (
                <div className="lesson-theory__copy theory-example">
                  <p className="theory-kind">Разобранный пример</p>
                  {passage && <LearnPassageView passage={passage} />}
                  <QuestionContent question={example.question} />
                  <ExampleChoices
                    key={example.question.id}
                    question={example.question}
                  />
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSolution(true);
                    }}
                  >
                    Показать решение
                  </Button>
                  <LessonDialog
                    open={solution}
                    onOpenChange={setSolution}
                    title="Разбор примера"
                    description="Решение и ответ"
                  >
                    <p>
                      <MathText text={example.solution} />
                    </p>
                    {answer && (
                      <p>
                        Ответ: <MathText text={answer} />
                      </p>
                    )}
                    <div className="lesson-dialog__actions">
                      <Button
                        onClick={() => {
                          setSolution(false);
                        }}
                      >
                        Понятно
                      </Button>
                    </div>
                  </LessonDialog>
                </div>
              )}
            </>
          ) : (
            blocks.map((block, i) => (
              <TheoryBlock key={i} block={block} readOnly />
            ))
          )}
          {subject && query.isSuccess && count === 0 && (
            <div className="lesson-theory__copy">
              <p>Конспект этого юнита пока готовится.</p>
              {resource && (
                <p>
                  {resource.source.book} · с. {resource.source.startPage}
                </p>
              )}
            </div>
          )}
        </section>
      </main>
      {((active && theory.isSuccess) || finishedReading) && (
        <footer className="lesson-footer">
          <div className="lesson-footer__inner">
            <div className="lesson-footer__message">
              {active && count > 1 && (
                <div className="lesson-theory__dots" aria-hidden="true">
                  {Array.from({ length: count }, (_, i) => (
                    <span
                      key={i}
                      className={i <= index ? 'is-read' : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
            <div className="lesson-footer__actions">
              {active && index > 0 && (
                <Button
                  variant="ghost"
                  disabled={start.isPending}
                  onClick={() => {
                    turn(index - 1);
                  }}
                >
                  <ArrowLeft size={18} aria-hidden="true" /> Назад
                </Button>
              )}
              {active && index + 1 < count ? (
                <Button
                  onClick={() => {
                    turn(index + 1);
                  }}
                >
                  Продолжить <ArrowRight size={18} aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  loading={start.isPending}
                  onClick={() => {
                    start.mutate({
                      kind: active ? 'theory_complete' : 'unit',
                      slug,
                    });
                  }}
                >
                  {active ? 'Понятно, дальше' : 'К практике'}{' '}
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              )}
            </div>
            <LearnActionError error={start.error} />
          </div>
        </footer>
      )}
    </div>
  );
}
