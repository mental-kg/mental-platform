import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { sessionOptions } from '@/entities/session';
import {
  TrialBanner,
  TrialWelcomeDialog,
} from '@/features/subscription-access';
import { StreakChip } from '@/features/streak';
import {
  PlatformSidebar,
  PlatformTopbar,
} from '@/features/platform-navigation';
export function PlatformLayout({ children }: { children?: ReactNode }) {
  const session = useQuery(sessionOptions());
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const hasPathStats = pathname === '/path' || pathname === '/path/';
  return (
    <div className="platform-landing platform-home-scope">
      <PlatformSidebar />
      <div className="platform-frame">
        <PlatformTopbar
          profileName={session.data?.name ?? 'Мой аккаунт'}
          streak={session.data && !hasPathStats ? <StreakChip /> : undefined}
        />
        <main id="platform-main" className="platform-landing__main">
          <TrialWelcomeDialog />
          {pathname !== '/premium' && <TrialBanner />}
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
