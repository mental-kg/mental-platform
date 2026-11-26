import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, BookOpen, ChevronRight } from 'lucide-react';
import {
  learnLibraryOptions,
  learnTheoryOptions,
  learnUnitOptions,
  type LearnTheoryBlock,
} from '@/entities/learning-path';
import { LearnActionError, useLearnStart } from '@/features/learn-activity';
import { LearnPassageView, QuestionContent } from '@/features/learn-material';
import {
  Button,
  ErrorState,
  LoadingState,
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
      className="learn-content-card learn-theory-block"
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
  const blocks = active
    ? (theory.data?.blocks ?? [])
    : (resource?.theory ?? []);
  const search = subject ? { subject, unit: slug } : {};
  const returnLink =
    readOnly && subject ? (
      <Link to="/library/$subject" params={{ subject }}>
        <ArrowLeft size={18} aria-hidden="true" /> Библиотека
      </Link>
    ) : (
      <Link to="/path" search={search}>
        <ArrowLeft size={18} aria-hidden="true" /> К пути
      </Link>
    );
  return (
    <main className="learn-workspace">
      <div className="learn-content-page learn-theory">
        <Button asChild variant="ghost">
          {returnLink}
        </Button>
        <header>
          <BookOpen size={23} aria-hidden="true" />
          <h1>{detail.data?.title ?? 'Теория'}</h1>
        </header>
        {(detail.isPending ||
          (active && theory.isPending) ||
          (subject && !active && library.isPending)) && (
          <LoadingState text="Загружаем теорию…" />
        )}
        {detail.isError && (
          <ErrorState
            error={detail.error}
            onRetry={() => void detail.refetch()}
          />
        )}
        {active && theory.isError && (
          <ErrorState
            error={theory.error}
            onRetry={() => void theory.refetch()}
          />
        )}
        {!active && library.isError && (
          <ErrorState
            error={library.error}
            onRetry={() => void library.refetch()}
          />
        )}
        {blocks.map((block, index) => (
          <TheoryBlock key={index} block={block} readOnly={!active} />
        ))}
        {active &&
          theory.data?.examples.map((example) => {
            const passage = theory.data.passages.find(
              (entry) => entry.id === example.question.passageId,
            );
            const answer =
              example.question.options.find(
                (option) => option.id === example.correctAnswer,
              )?.text ?? example.correctAnswer;
            return (
              <section
                className="learn-content-card learn-theory-block"
                key={example.question.id}
              >
                <p className="learn-theory-tag">Разобранный пример</p>
                {passage && <LearnPassageView passage={passage} />}
                <QuestionContent question={example.question} />
                <details>
                  <summary>Показать решение</summary>
                  <p>
                    <MathText text={example.solution} />
                  </p>
                  <p>
                    Ответ: <MathText text={answer} />
                  </p>
                </details>
              </section>
            );
          })}
        {!active && library.isSuccess && blocks.length === 0 && (
          <div className="learn-content-card">
            <p>Конспект этого юнита пока готовится.</p>
            {resource && (
              <p>
                {resource.source.book} · с. {resource.source.startPage}
              </p>
            )}
          </div>
        )}
        {active && theory.isSuccess && (
          <Button
            loading={start.isPending}
            onClick={() => {
              start.mutate({ kind: 'theory_complete', slug });
            }}
          >
            Понятно, дальше
          </Button>
        )}
        {finishedReading && (
          <Button
            loading={start.isPending}
            onClick={() => {
              start.mutate({ kind: 'unit', slug });
            }}
          >
            К практике
          </Button>
        )}
        <LearnActionError error={start.error} />
      </div>
    </main>
  );
}
