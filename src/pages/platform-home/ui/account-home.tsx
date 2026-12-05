import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight, ChevronRight, Flame, Zap } from 'lucide-react';
import {
  accountActiveOptions,
  diagnosticApi,
  type DiagnosticMetadata,
} from '@/entities/diagnostic';
import { bankSectionsOptions } from '@/entities/learning';
import { CharacterSceneView } from '@/entities/character-scene';
import {
  currentLearnUnit,
  learnMeOptions,
  learnPathOptions,
  learnTodayOptions,
  selectLearnSubject,
} from '@/entities/learning-path';
import { isSubscriptionRequired } from '@/entities/subscription';
import { SubscriptionCard } from '@/features/subscription-access';
import { LearnStartButton } from '@/features/learn-activity';
import { ReminderPrompt } from '@/features/reminder-channels';
import type { Session } from '@/entities/session';
import { Button, Skeleton } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import {
  stopwatchIllustration,
  examPaperIllustration,
  targetIllustration,
} from '@/shared/illustrations';
import { homeDirections } from '../model/home-directions';
import { pluralRu } from '@/shared/lib/plural-ru';
import { AttemptHistory } from './attempt-history';
import { HomeGoalCard } from './home-goal-card';
import './account-home.css';

const variantTitles = { short: 'Короткий пробник', full: 'Полный пробник' };

function HomeIssue({
  title,
  error,
  retry,
}: {
  title: string;
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="home-issue" role="alert">
      <h3>{title}</h3>
      <p>{errorMessage(error)}</p>
      <Button variant="outline" onClick={retry}>
        Повторить
      </Button>
    </div>
  );
}

function NextAction({ exams }: { exams: DiagnosticMetadata[] | undefined }) {
  const active = useQuery(accountActiveOptions());
  const candidate = active.data?.attempt;
  const resume = candidate?.status === 'in_progress' ? candidate : undefined;
  const exam = exams?.find((entry) => entry.variant === resume?.variant);
  const answered = resume?.sections.reduce(
    (total, section) => total + section.answered_count,
    0,
  );
  const percentage =
    exam && resume?.sections.length && answered !== undefined
      ? Math.min(100, Math.round((answered / exam.question_count) * 100))
      : null;
  if (active.isPending)
    return (
      <div className="home-next home-next--loading" role="status">
        <Skeleton className="home-next__art" />
        <div>
          <Skeleton style={{ height: 24, width: '80%' }} />
          <Skeleton style={{ height: 60, marginTop: 20 }} />
          <span className="sr-only">Проверяем незавершённый пробник…</span>
        </div>
      </div>
    );
  if (active.isError)
    return (
      <HomeIssue
        title="Не удалось проверить текущий пробник"
        error={active.error}
        retry={() => void active.refetch()}
      />
    );
  if (!resume) return null;
  const image =
    resume.variant === 'full' ? examPaperIllustration : stopwatchIllustration;
  return (
    <div className="home-next-stack">
      <article className="home-next">
        <div className="home-next__art">
          <img src={image} width={240} height={180} alt="" />
        </div>
        <div className="home-next__body">
          <span className="home-exam-kind">Пробник ОРТ</span>
          <h2>Продолжите свой пробник</h2>
          <p>Время начатого пробника продолжает идти.</p>
          <span className="home-next__detail">
            {resume.variant ? variantTitles[resume.variant] : 'Пробник ОРТ'} · в
            процессе
          </span>
          {percentage !== null && (
            <div className="home-next__progress">
              <progress
                value={percentage}
                max={100}
                aria-label="Доля вопросов с ответами"
              />
              <span>{percentage}%</span>
            </div>
          )}
          <Button asChild>
            <Link to="/ort/exam/$attemptId" params={{ attemptId: resume.id }}>
              Продолжить пробник <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </article>
    </div>
  );
}

function HomeLearningPath() {
  const plan = useQuery(learnTodayOptions());
  const subject = selectLearnSubject(undefined, plan.data);
  const path = useQuery({
    ...learnPathOptions(subject),
    enabled: !plan.isPending,
  });
  const unit = currentLearnUnit(path.data, plan.data);
  const locked = isSubscriptionRequired(path.error);
  return (
    <article className="home-next home-learning-path">
      <div className="home-next__art">
        {unit && path.data?.subject.character.isActive ? (
          <CharacterSceneView subject={subject} sceneKey={unit.animationKey} />
        ) : (
          <img src={targetIllustration} width={240} height={180} alt="" />
        )}
      </div>
      <div className="home-next__body">
        <span
          className="home-exam-kind"
          style={unit ? { color: unit.color.shadow } : undefined}
        >
          Мой путь
        </span>
        <h2>{unit?.title ?? 'Подготовка по юнитам'}</h2>
        {unit && (
          <p>
            {path.data?.subject.title} · Юнит {unit.number}
          </p>
        )}
        {!unit && !locked && (
          <p>Открой программу, план на сегодня и прогноз балла.</p>
        )}
        {locked && <p>Оформи подписку, чтобы продолжить занятия.</p>}
        {unit ? (
          <LearnStartButton
            className="learn-button"
            action={{ kind: 'unit', slug: unit.slug }}
          >
            Продолжить
          </LearnStartButton>
        ) : (
          <Button asChild className="learn-button">
            {locked ? (
              <Link to="/premium">Посмотреть тарифы</Link>
            ) : (
              <Link to="/path">Открыть путь</Link>
            )}
          </Button>
        )}
      </div>
    </article>
  );
}

function Directions() {
  const [expanded, setExpanded] = useState(false);
  const bank = useQuery(bankSectionsOptions());
  const directions = expanded ? homeDirections : homeDirections.slice(0, 3);
  return (
    <section className="home-section" aria-labelledby="home-directions-title">
      <div className="home-section__heading">
        <h2 id="home-directions-title">Направления подготовки</h2>
        <button
          type="button"
          className="home-text-button"
          aria-expanded={expanded}
          aria-controls="home-directions"
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          {expanded ? 'Свернуть' : 'Все направления'}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="home-directions" id="home-directions">
        {directions.map((direction) => {
          const published = bank.data?.find(
            (section) => section.section === direction.id && section.count > 0,
          );
          return (
            <article className="home-direction" key={direction.id}>
              <div className="home-direction__art">
                <img
                  src={direction.image}
                  width="240"
                  height="180"
                  alt=""
                  loading="lazy"
                />
              </div>
              <div className="home-direction__body">
                <h3>{direction.title}</h3>
                <p>{direction.description}</p>
                {published ? (
                  <Link to="/library">
                    Посмотреть темы <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : (
                  <Link to="/probniki">
                    Задания в пробниках{' '}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {bank.isError && (
        <p className="home-bank-note" role="status">
          Список тем временно недоступен. Пробники можно открыть отдельно.
        </p>
      )}
    </section>
  );
}

function PreparationRail({ profile }: { profile: Session }) {
  const me = useQuery(learnMeOptions());
  return (
    <aside className="home-rail" aria-label="Ваша подготовка">
      {me.data && (
        <section
          className="learn-content-card home-learning-stats"
          aria-label="Серия и очки"
        >
          <p>
            <Flame size={18} aria-hidden="true" /> Серия:{' '}
            {me.data.streak.current}{' '}
            {pluralRu(me.data.streak.current, ['день', 'дня', 'дней'])}
          </p>
          <p>
            <Zap size={18} aria-hidden="true" /> {me.data.xp}{' '}
            {pluralRu(me.data.xp, ['очко', 'очка', 'очков'])}
          </p>
        </section>
      )}
      <HomeGoalCard profile={profile} />
      <SubscriptionCard />
    </aside>
  );
}

export function AccountHome({ profile }: { profile: Session }) {
  const metadata = useQuery({
    queryKey: ['diagnostic', 'metadata'],
    queryFn: ({ signal }) => diagnosticApi.metadata(signal),
    staleTime: 300_000,
    retry: false,
  });
  return (
    <div className="account-platform account-home">
      <header className="home-greeting">
        <h1>
          {profile.name
            ? `Продолжим учиться, ${profile.name.split(' ')[0] ?? profile.name}`
            : 'Продолжим подготовку'}
        </h1>
      </header>
      <ReminderPrompt />
      <div className="home-layout">
        <div className="home-content">
          <NextAction exams={metadata.data?.items} />
          <HomeLearningPath />
          <Directions />
          <div className="home-section home-recent">
            <AttemptHistory compact />
          </div>
        </div>
        <PreparationRail profile={profile} />
      </div>
    </div>
  );
}
