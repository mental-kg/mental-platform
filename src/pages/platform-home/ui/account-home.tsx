import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  ChevronRight,
  Clock3,
  ListChecks,
  GraduationCap,
} from 'lucide-react';
import {
  accountActiveOptions,
  diagnosticApi,
  entitlementsOptions,
  type DiagnosticMetadata,
} from '@/entities/diagnostic';
import { bankSectionsOptions } from '@/entities/learning';
import { subjectLabels, type Session } from '@/entities/session';
import { Button, Skeleton } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import {
  stopwatchIllustration,
  examPaperIllustration,
  targetIllustration,
} from '@/shared/illustrations';
import { homeDirections } from '../model/home-directions';
import { AttemptHistory } from './attempt-history';
import { AccountStreak } from './account-streak';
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

function ExamFacts({ exam }: { exam: DiagnosticMetadata }) {
  return (
    <div className="home-exam-facts">
      <span>
        <Clock3 size={15} aria-hidden="true" />
        {Math.ceil(exam.maximum_duration_sec / 60)} мин
      </span>
      <span>
        <ListChecks size={15} aria-hidden="true" />
        {exam.question_count} вопросов
      </span>
    </div>
  );
}

function NextAction({ exams }: { exams: DiagnosticMetadata[] | undefined }) {
  const shortExam = exams?.find((exam) => exam.variant === 'short');
  const active = useQuery(accountActiveOptions());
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
  const attempt = active.data.attempt;
  const resumable = attempt?.status === 'in_progress' ? attempt : null;
  const activeExam = exams?.find((exam) => exam.variant === resumable?.variant);
  const answered = resumable?.sections.reduce(
    (sum, section) => sum + section.answered_count,
    0,
  );
  const progress =
    activeExam && resumable?.sections.length && answered !== undefined
      ? Math.min(100, Math.round((answered / activeExam.question_count) * 100))
      : null;
  return (
    <div className="home-next-stack">
      <article className="home-next">
        <div className="home-next__art">
          <img
            src={
              resumable?.variant === 'full'
                ? examPaperIllustration
                : stopwatchIllustration
            }
            width="240"
            height="180"
            alt=""
          />
        </div>
        <div className="home-next__body">
          <span className="home-exam-kind">Пробник ОРТ</span>
          <h2>
            {resumable ? 'Продолжите свой пробник' : 'Узнайте, с чего начать'}
          </h2>
          <p>
            {resumable
              ? 'Вернитесь к заданиям и завершите начатое. Время пробника продолжает идти.'
              : 'Проверьте знания по разделам ОРТ. Результат поможет выбрать, над чем поработать.'}
          </p>
          {resumable ? (
            <span className="home-next__detail">
              {resumable.variant
                ? variantTitles[resumable.variant]
                : 'Пробник ОРТ'}{' '}
              · в процессе
            </span>
          ) : shortExam ? (
            <ExamFacts exam={shortExam} />
          ) : (
            <span className="home-next__detail">
              Короткий или полный формат
            </span>
          )}
          {progress !== null && (
            <div className="home-next__progress">
              <progress
                value={progress}
                max={100}
                aria-label="Доля вопросов с ответами"
              />
              <span>{progress}%</span>
            </div>
          )}
          {resumable ? (
            <Link
              to="/ort/exam/$attemptId"
              params={{ attemptId: resumable.id }}
              className="ui-button ui-button-primary"
            >
              Продолжить пробник <ArrowRight size={17} aria-hidden="true" />
            </Link>
          ) : shortExam ? (
            <Link
              to="/ort"
              search={{ variant: 'short' }}
              className="ui-button ui-button-primary"
            >
              Начать короткий пробник{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/probniki" className="ui-button ui-button-primary">
              Выбрать пробник <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      </article>
    </div>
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
  const access = useQuery(entitlementsOptions());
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
        <Link to="/settings" className="home-rail-link">
          Изменить профиль <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </section>
      <section
        className="home-rail-card home-access"
        aria-labelledby="home-access-title"
      >
        <h2 id="home-access-title">Доступ к занятиям</h2>
        {access.isPending ? (
          <p role="status">Проверяем доступ…</p>
        ) : access.isError ? (
          <>
            <p role="alert">Не удалось проверить доступ.</p>
            <button
              type="button"
              className="home-text-button"
              onClick={() => void access.refetch()}
            >
              Повторить
            </button>
          </>
        ) : (
          <>
            <p className="home-access__level">
              {access.data.access_level === 'premium'
                ? 'Premium'
                : 'Бесплатный доступ'}
            </p>
            <p>Условия выбранного формата доступны на странице пробника.</p>
            <Link to="/probniki" className="home-rail-link">
              Открыть пробники <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </>
        )}
      </section>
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
