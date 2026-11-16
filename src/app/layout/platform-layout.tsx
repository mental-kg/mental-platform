import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { sessionOptions } from '@/entities/session';
import { TrialBanner } from '@/features/subscription-access';
import {
  PlatformSidebar,
  PlatformTopbar,
} from '@/features/platform-navigation';
export function PlatformLayout({ children }: { children?: ReactNode }) {
  const session = useQuery(sessionOptions());
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  return (
    <div className="platform-landing platform-home-scope">
      <PlatformSidebar />
      <div className="platform-frame">
        <PlatformTopbar profileName={session.data?.name ?? 'Мой аккаунт'} />
        <main id="platform-main" className="platform-landing__main">
          {pathname !== '/premium' && <TrialBanner />}
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
