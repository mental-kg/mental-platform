import { HomeMiki } from './home-miki';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight, ChevronRight, GraduationCap } from 'lucide-react';
import {
  accountActiveOptions,
  diagnosticApi,
  type DiagnosticMetadata,
} from '@/entities/diagnostic';
import { bankSectionsOptions } from '@/entities/learning';
import { studyPlanOptions } from '@/entities/study-plan';
import { isSubscriptionRequired } from '@/entities/subscription';
import { SubscriptionCard } from '@/features/subscription-access';
import { subjectLabels, type Session } from '@/entities/session';
import { Button, Skeleton } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import {
  stopwatchIllustration,
  examPaperIllustration,
  targetIllustration,
  calculatorIllustration,
  openBookIllustration,
  connectionsIllustration,
  letterCardsIllustration,
} from '@/shared/illustrations';
import { homeDirections } from '../model/home-directions';
import { nextPlanTask } from '../model/next-plan-task';
import { AttemptHistory } from './attempt-history';
import { AccountStreak } from './account-streak';
import './account-home.css';

const variantTitles = { short: 'Короткий пробник', full: 'Полный пробник' };
const taskArt: Record<string, string> = {
  Математика: calculatorIllustration,
  Чтение: openBookIllustration,
  Аналогии: connectionsIllustration,
  Грамматика: letterCardsIllustration,
};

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
  const plan = useQuery({
    ...studyPlanOptions(),
    enabled: active.isSuccess && !resume,
  });
  const task = plan.data && nextPlanTask(plan.data);
  const locked = isSubscriptionRequired(plan.error);
  const exam = exams?.find((entry) => entry.variant === resume?.variant);
  const answered = resume?.sections.reduce(
    (total, section) => total + section.answered_count,
    0,
  );
  const percentage =
    exam && resume?.sections.length && answered !== undefined
      ? Math.min(100, Math.round((answered / exam.question_count) * 100))
      : null;
  if (active.isPending || (active.isSuccess && !resume && plan.isPending))
    return (
      <div className="home-next home-next--loading" role="status">
        <Skeleton className="home-next__art" />
        <div>
          <Skeleton style={{ height: 24, width: '80%' }} />
          <Skeleton style={{ height: 60, marginTop: 20 }} />
          <span className="sr-only">
            {active.isPending
              ? 'Проверяем незавершённый пробник…'
              : 'Загружаем план…'}
          </span>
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
  const topic = plan.data?.units.find(
    (unit) => unit.id === task?.unitId,
  )?.title;
  const image = task
    ? (taskArt[task.subject] ?? targetIllustration)
    : resume?.variant === 'full'
      ? examPaperIllustration
      : stopwatchIllustration;
  const heading = resume
    ? 'Продолжите свой пробник'
    : locked
      ? 'Пробный период закончился'
      : (task?.title ?? 'Пройдите пробник, чтобы обновить план');
  const label = resume ? 'Пробник ОРТ' : 'Мой план';
  return (
    <>
      <div className="home-next-stack">
        <article className="home-next">
          <div className="home-next__art">
            <img src={image} width={240} height={180} alt="" />
          </div>
          <div className="home-next__body">
            <span className="home-exam-kind">{label}</span>
            <h2>{heading}</h2>
            {resume && <p>Время начатого пробника продолжает идти.</p>}
            {locked && <p>Оформите подписку, чтобы продолжить занятия.</p>}
            {resume && (
              <span className="home-next__detail">
                {resume.variant ? variantTitles[resume.variant] : 'Пробник ОРТ'}{' '}
                · в процессе
              </span>
            )}
            {!resume && task && !locked && (
              <span className="home-next__detail">
                {task.minutes} мин{topic && ' · ' + topic}
              </span>
            )}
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
              {resume ? (
                <Link
                  to="/ort/exam/$attemptId"
                  params={{ attemptId: resume.id }}
                >
                  Продолжить пробник <ArrowRight size={17} aria-hidden="true" />
                </Link>
              ) : locked ? (
                <Link to="/premium">
                  Посмотреть тарифы <ArrowRight size={17} aria-hidden="true" />
                </Link>
              ) : task ? (
                <Link
                  to="/homework"
                  search={{ item: task.id, view: 'path', mission: 'all' }}
                >
                  Продолжить <ArrowRight size={17} aria-hidden="true" />
                </Link>
              ) : (
                <Link to="/probniki">
                  Выбрать пробник <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
            </Button>
          </div>
        </article>
      </div>
      {(resume || task || locked) && (
        <Link className="home-rail-link" to="/probniki">
          Пройти пробник
        </Link>
      )}
      {!resume && plan.isError && !locked && (
        <HomeIssue
          title="Не удалось загрузить план"
          error={plan.error}
          retry={() => void plan.refetch()}
        />
      )}
    </>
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
      <p className="home-section__intro">
        Пять разделов ОРТ. Задания по ним — в пробниках.
      </p>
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
                  <Link to="/assignments" search={{ section: direction.id }}>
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
  return (
    <aside className="home-rail" aria-label="Ваша подготовка">
      <AccountStreak />
      <section
        className="home-rail-card home-personal-goal"
        aria-labelledby="home-goal-title"
      >
        <div className="home-rail-heading">
          <h2 id="home-goal-title">Ваша цель</h2>
          <img src={targetIllustration} width="72" height="54" alt="" />
        </div>
        <p className="home-personal-goal__text">
          {profile.goal ?? 'Добавьте цель, к которой хотите прийти.'}
        </p>
        <p className="home-profile-grade">
          <GraduationCap size={17} aria-hidden="true" />
          {profile.grade === null
            ? 'Класс не указан'
            : `${String(profile.grade)} класс`}
        </p>
        {profile.subjects.length > 0 && (
          <ul className="home-subjects">
            {profile.subjects.map((subject) => (
              <li key={subject}>{subjectLabels[subject]}</li>
            ))}
          </ul>
        )}
      </section>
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
      <header className="home-greeting miki-heading">
        <HomeMiki />
        <h1>
          {profile.name
            ? `Продолжим учиться, ${profile.name.split(' ')[0] ?? profile.name}`
            : 'Продолжим подготовку'}
        </h1>
      </header>
      <div className="home-layout">
        <div className="home-content">
          <NextAction exams={metadata.data?.items} />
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
