import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Flame, Target, Zap } from 'lucide-react';
import { CharacterSceneView } from '@/entities/character-scene';
import {
  learnMeOptions,
  learnPathOptions,
  learnSubjectFromSlug,
  learnUnitOptions,
  unitClosed,
  type LearnResult,
  type LearnSession,
} from '@/entities/learning-path';
import { LearnStartButton } from '@/features/learn-activity';
import { DiagnosticSummary } from '@/features/learn-diagnostic';
import {
  ComparisonColumns,
  QuestionFigure,
  ReviewPassage,
} from '@/features/learn-material';
import { pluralRu } from '@/shared/lib/plural-ru';
import { Button, MathText, ResultCount, focusLessonHeading } from '@/shared/ui';
import { MikiCompanion } from '@/shared/ui/miki';
import { kindLabel } from '../model/session-flow';
import { SessionFrame } from './session-frame';

function ResultReviews({
  result,
  session,
}: {
  result: LearnResult;
  session: LearnSession;
}) {
  const errors = result.reviews.filter((item) => !item.isCorrect);
  if (!errors.length) return null;
  return (
    <section className="learn-result-reviews">
      <h3>Разбор ошибок</h3>
      <ul>
        {errors.map((item) => {
          const question = session.questions.find(
            ({ id }) => id === item.itemId,
          );
          const passage = session.passages.find(
            ({ id }) => id === question?.passageId,
          );
          const correct =
            question?.options.find(({ id }) => id === item.correctAnswer)
              ?.text ?? item.correctAnswer;
          return (
            <li key={item.itemId}>
              {question && <strong>{question.topic}</strong>}
              {passage && (
                <ReviewPassage
                  title={passage.title}
                  blocks={[passage, passage.textA, passage.textB]}
                />
              )}
              {question && (
                <>
                  <p>
                    <MathText text={question.stem} />
                  </p>
                  <ComparisonColumns
                    a={question.columnA}
                    b={question.columnB}
                  />
                  <QuestionFigure figure={question.figure} />
                </>
              )}
              {item.explanation && (
                <p>
                  <MathText text={item.explanation} />
                </p>
              )}
              <p>
                Ответ: <MathText text={correct} />
              </p>
              {item.solution && (
                <details>
                  <summary>Решение</summary>
                  <MathText text={item.solution} />
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SessionOutcome({
  session,
  result,
  showStreak,
  sound,
  dismissStreak,
}: {
  session: LearnSession;
  result: LearnResult;
  sound: { enabled: boolean; toggle: () => void };
  showStreak: boolean;
  dismissStreak: () => void;
}) {
  const subject = learnSubjectFromSlug(session.sectionSlug ?? session.unitSlug);
  const path = useQuery({
    ...learnPathOptions(subject ?? 'math'),
    enabled: Boolean(subject),
  });
  const unit = useQuery({
    ...learnUnitOptions(session.unitSlug ?? ''),
    enabled: Boolean(session.unitSlug),
  });
  const me = useQuery(learnMeOptions());
  const section = path.data?.sections.find(
    (entry) => entry.slug === session.sectionSlug,
  );
  const scene = result.sectionClosed
    ? section?.sectionTest.animationKey
    : result.unitClosed
      ? unit.data?.animationKey
      : undefined;
  const total = result.total;
  const accuracy = total > 0 ? Math.round((result.correct / total) * 100) : 0;
  const title = result.sectionClosed
    ? `${section?.label ?? 'Секция'} сдана!`
    : result.unitClosed
      ? 'Юнит закрыт!'
      : result.kind === 'section_test'
        ? result.passed
          ? 'Тест секции сдан'
          : 'Тест секции пока не сдан'
        : result.kind === 'mini_test' || result.kind === 'rework_test'
          ? `${kindLabel[result.kind]}: ${String(result.correct)} из ${String(total)}`
          : result.kind === 'entry' && result.unitState === 'mini_test'
            ? 'Сразу к мини-тесту'
            : result.kind === 'diagnostic'
              ? 'Диагностика завершена'
              : 'Занятие завершено';
  const continueUnit =
    session.unitSlug &&
    unit.data?.currentStep &&
    !unitClosed(unit.data.state) &&
    unit.data.state !== 'paused' &&
    unit.data.state !== 'locked'
      ? session.unitSlug
      : undefined;
  const reopened =
    section?.units.filter((entry) => entry.state === 'reopened') ?? [];
  const covered = section?.units.filter((entry) => entry.closedByTest) ?? [];
  const base = unit.data?.prerequisites.find(
    (entry) => !unitClosed(entry.state),
  );
  const successor = result.unlockedUnits[0];
  const next =
    result.unitClosed && successor
      ? { slug: successor, text: 'Следующий юнит' }
      : result.kind === 'section_test' && reopened[0]
        ? { slug: reopened[0].slug, text: 'Начать доработку' }
        : continueUnit &&
            !['review', 'free_practice', 'mistakes'].includes(result.kind)
          ? {
              slug: continueUnit,
              text:
                unit.data?.currentStep === 'fixing'
                  ? 'Разобрать ошибки'
                  : unit.data?.currentStep === 'prerequisites'
                    ? 'Проверить основы'
                    : unit.data?.currentStep === 'mini_test'
                      ? 'К мини-тесту'
                      : unit.data?.currentStep === 'theory'
                        ? 'К теории'
                        : 'Продолжить',
            }
          : undefined;
  const streak = result.streakCurrent ?? me.data?.streak.current;
  const search = subject ? { subject } : {};
  const streakCaption =
    streak === undefined
      ? undefined
      : `${String(streak)} ${pluralRu(streak, ['день', 'дня', 'дней'])}`;
  if (showStreak && streakCaption && !result.diagnostic) {
    return (
      <SessionFrame
        title="Серия"
        sound={sound}
        done={total}
        total={total}
        ms={null}
        subject={subject}
        result
        body={
          <section className="lesson-interlude lesson-result learn-result">
            <MikiCompanion
              className="miki-result"
              size={160}
              state="streak"
              decorative
            />
            <h2 tabIndex={-1} ref={focusLessonHeading}>
              Серия продлена!
            </h2>
            <p>{streakCaption} подряд</p>
            <div className="lesson-result__actions">
              <Button onClick={dismissStreak}>Продолжить</Button>
            </div>
          </section>
        }
      />
    );
  }
  return (
    <SessionFrame
      title="Итог"
      sound={sound}
      done={total}
      total={total}
      ms={null}
      subject={subject}
      result
      body={
        result.diagnostic ? (
          <DiagnosticSummary result={result.diagnostic} lesson />
        ) : (
          <section className="lesson-interlude lesson-result learn-result">
            {scene && subject ? (
              <CharacterSceneView
                className="learn-result-scene"
                subject={subject}
                sceneKey={scene}
              />
            ) : (
              <MikiCompanion
                className="miki-result"
                size={160}
                decorative
                reaction={{
                  id: session.id,
                  state: result.passed ? 'celebrate' : 'hello',
                }}
              />
            )}
            <h2 tabIndex={-1} ref={focusLessonHeading}>
              {title}
            </h2>
            {unit.data && <p>{unit.data.title}</p>}
            {result.kind === 'entry' && result.unitState === 'mini_test' && (
              <p>Ты уже знаешь основы этой темы.</p>
            )}
            {!result.passed && unit.data?.currentStep === 'prerequisites' && (
              <p>Проверим, что под этим юнитом.</p>
            )}
            {unit.data?.reason && !result.unitClosed && (
              <p>{unit.data.reason}</p>
            )}
            {result.unitState === 'paused' && base && subject && (
              <Link
                className="learn-text-button"
                to="/path"
                search={{ subject, unit: base.slug }}
              >
                Сначала закроем «{base.title}»
              </Link>
            )}
            <dl className="lesson-result__stats">
              <div>
                <Target size={24} aria-hidden="true" />
                <dt>Точность</dt>
                <dd>
                  <ResultCount value={accuracy} suffix="%" />
                </dd>
              </div>
              {result.xp > 0 && (
                <div>
                  <Zap size={24} aria-hidden="true" />
                  <dt>Очки</dt>
                  <dd>
                    +<ResultCount value={result.xp} />
                  </dd>
                </div>
              )}
              {streakCaption && (
                <div>
                  <Flame size={24} aria-hidden="true" />
                  <dt>Серия</dt>
                  <dd>{streakCaption}</dd>
                </div>
              )}
            </dl>
            {result.kind === 'section_test' && (
              <p>
                {result.correct} из {total} верных ответов
              </p>
            )}
            {result.kind === 'section_test' && covered.length > 0 && (
              <p>
                По тесту засчитаны:{' '}
                {covered.map(({ title: name }) => name).join(', ')}.
              </p>
            )}
            {result.kind === 'section_test' && reopened.length > 0 && (
              <p>
                Доработать: {reopened.map(({ title: name }) => name).join(', ')}
                .
              </p>
            )}
            <div className="lesson-result__actions">
              {next && (
                <LearnStartButton action={{ kind: 'unit', slug: next.slug }}>
                  {next.text}
                </LearnStartButton>
              )}
              <Button variant={next ? 'ghost' : 'default'} asChild>
                <Link to="/path" search={search}>
                  К пути
                </Link>
              </Button>
            </div>
            <ResultReviews result={result} session={session} />
          </section>
        )
      }
    />
  );
}
