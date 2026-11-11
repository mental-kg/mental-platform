import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { sessionOptions } from '@/entities/session';
import { LoadingState } from '@/shared/ui';
import { AccountHome } from './account-home';
import { AccountCourses } from './account-courses';
import { AttemptHistory } from './attempt-history';
import { AccountGoals } from './account-goals';
import { AccountPractice } from './account-practice';
import { AccountLearningProgress } from './account-learning-progress';
import type { PlatformView } from '../model/view';
import './account-platform.css';

export function AccountPlatformPage({
  view,
  section,
  attemptId,
}: {
  view: PlatformView;
  section?: string;
  attemptId?: string;
}) {
  const session = useQuery(sessionOptions());
  if (session.isPending || !session.data)
    return <LoadingState text="Загружаем аккаунт…" />;
  const profile = session.data;
  if (view === 'dashboard') return <AccountHome profile={profile} />;
  return (
    <div className="account-platform">
      {view === 'progress' && (
        <>
          <header className="account-heading">
            <h1>Мой прогресс</h1>
            <p>Здесь показаны занятия, цели и история пробников аккаунта.</p>
          </header>
          <AccountLearningProgress />
          <AccountGoals subjects={profile.subjects} />
          <AttemptHistory />
        </>
      )}
      {view === 'assignments' && (
        <AccountCourses {...(section ? { section } : {})} />
      )}
      {view === 'practice' && (
        <AccountPractice {...(attemptId ? { attemptId } : {})} />
      )}
      {view === 'homework' && (
        <>
          <header className="account-heading">
            <h1>Мой план</h1>
          </header>
          <div className="account-empty">
            <h2>Домашние задания пока недоступны</h2>
            <p>
              Здесь появятся задания для вашего аккаунта. Сейчас можно
              продолжить подготовку в пробниках.
            </p>
            <Link className="ui-button ui-button-primary" to="/probniki">
              Выбрать пробник
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
