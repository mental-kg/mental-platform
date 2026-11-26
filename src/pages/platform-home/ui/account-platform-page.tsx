import { useQuery } from '@tanstack/react-query';
import { sessionOptions } from '@/entities/session';
import { LoadingState } from '@/shared/ui';
import { AccountHome } from './account-home';
import { AttemptHistory } from './attempt-history';
import { AccountGoals } from './account-goals';
import { AccountPractice } from './account-practice';
import { AccountLearningProgress } from './account-learning-progress';
import { GoalTrend } from './goal-trend';
import type { PlatformView } from '../model/view';
import './account-platform.css';

export function AccountPlatformPage({
  view = 'dashboard',
  attemptId,
}: {
  view?: PlatformView;
  attemptId?: string;
} = {}) {
  const session = useQuery(sessionOptions());
  if (session.isPending || !session.data)
    return <LoadingState text="Загружаем аккаунт…" />;
  if (view === 'practice' && attemptId)
    return <AccountPractice attemptId={attemptId} />;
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
          <GoalTrend />
          <AccountLearningProgress />
          <div id="learning-goals">
            <AccountGoals subjects={profile.subjects} />
          </div>
          <div id="attempt-history">
            <AttemptHistory />
          </div>
        </>
      )}
      {view === 'practice' && (
        <AccountPractice {...(attemptId ? { attemptId } : {})} />
      )}
    </div>
  );
}
