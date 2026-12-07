import { useQuery } from '@tanstack/react-query';
import { sessionOptions } from '@/entities/session';
import { LoadingState } from '@/shared/ui';
import { AccountHome } from './account-home';
import { AccountPractice } from './account-practice';
import { AccountProgress } from './account-progress';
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
  if (view === 'progress') return <AccountProgress />;
  return (
    <div className="account-platform">
      <AccountPractice />
    </div>
  );
}
