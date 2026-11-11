import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Outlet } from '@tanstack/react-router';
import { sessionOptions } from '@/entities/session';
import { useLearning } from '@/entities/learning';
import {
  PlatformSidebar,
  PlatformTopbar,
} from '@/features/platform-navigation';
export function PlatformLayout({ children }: { children?: ReactNode }) {
  const session = useQuery(sessionOptions());
  const learning = useLearning();
  return (
    <div className="platform-landing platform-home-scope">
      <PlatformSidebar />
      <div className="platform-frame">
        <PlatformTopbar
          data={learning.data}
          profileName={session.data?.name ?? 'Мой аккаунт'}
        />
        <main id="platform-main" className="platform-landing__main">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
