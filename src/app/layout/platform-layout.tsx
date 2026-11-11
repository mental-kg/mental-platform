import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { accountPreviewOptions } from '@/entities/account-preview';
import { env } from '@/shared/config';
import { sessionOptions } from '@/entities/session';
import { useLearning } from '@/entities/learning';
import {
  PlatformSidebar,
  PlatformTopbar,
} from '@/features/platform-navigation';
export function PlatformLayout({ children }: { children?: ReactNode }) {
  const session = useQuery(sessionOptions());
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const previewPath = [
    '/progress',
    '/settings',
    '/profile',
    '/saved',
    '/ranking',
  ].includes(pathname);
  const preview = useQuery({
    ...accountPreviewOptions(),
    enabled: env.accountPreview && previewPath,
  });
  const learning = useLearning();
  return (
    <div className="platform-landing platform-home-scope">
      <PlatformSidebar />
      <div className="platform-frame">
        <PlatformTopbar
          data={learning.data}
          profileName={
            (env.accountPreview && previewPath
              ? preview.data?.profile.name
              : session.data?.name) ?? 'Мой аккаунт'
          }
        />
        <main id="platform-main" className="platform-landing__main">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
