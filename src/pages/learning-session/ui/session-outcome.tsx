import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CircleCheck, ClipboardCheck, Flame, Trophy } from 'lucide-react';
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
import { pluralRu } from '@/shared/lib/plural-ru';
import { Button, MathText } from '@/shared/ui';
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
          const correct =
            question?.options.find(({ id }) => id === item.correctAnswer)
              ?.text ?? item.correctAnswer;
          return (
            <li key={item.itemId}>
              {question && <strong>{question.topic}</strong>}
              {question && (
                <p>
                  <MathText text={question.stem} />
                </p>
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
  dismissStreak,
}: {
  session: LearnSession;
  result: LearnResult;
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
        done={total}
        total={total}
        ms={null}
        subject={subject}
        result
        body={
          <section className="learn-result">
            <Flame
              className="learn-streak-celebration"
              size={78}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <h2>Серия продлена!</h2>
            <p>{streakCaption} подряд</p>
            <Button onClick={dismissStreak}>Дальше</Button>
          </section>
        }
      />
    );
  }
  return (
    <SessionFrame
      title="Итог"
      done={total}
      total={total}
      ms={null}
      subject={subject}
      result
      body={
        result.diagnostic ? (
          <DiagnosticSummary result={result.diagnostic} />
        ) : (
          <section className="learn-result">
            {scene && subject ? (
              <CharacterSceneView
                className="learn-result-scene"
                subject={subject}
                sceneKey={scene}
              />
            ) : result.sectionClosed ? (
              <Trophy size={50} aria-hidden="true" />
            ) : result.passed ? (
              <CircleCheck size={50} aria-hidden="true" />
            ) : (
              <ClipboardCheck size={50} aria-hidden="true" />
            )}
            <h2>{title}</h2>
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
            <div className="learn-result-tiles">
              <div>
                <span>Точность</span>
                <strong>{accuracy} %</strong>
              </div>
              {result.xp > 0 && (
                <div>
                  <span>Очки</span>
                  <strong>+{result.xp}</strong>
                </div>
              )}
              {streakCaption && (
                <div>
                  <span>Серия</span>
                  <strong>{streakCaption}</strong>
                </div>
              )}
            </div>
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
            <div className="learn-result-actions">
              <Button variant="outline" asChild>
                <Link to="/path" search={search}>
                  К пути
                </Link>
              </Button>
              {next && (
                <LearnStartButton action={{ kind: 'unit', slug: next.slug }}>
                  {next.text}
                </LearnStartButton>
              )}
            </div>
            <ResultReviews result={result} session={session} />
          </section>
        )
      }
    />
  );
}
