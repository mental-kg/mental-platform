import { z } from 'zod';
import { PlatformLayout } from './platform-layout';
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet, useRouterState } from '@tanstack/react-router';
import {
  sessionKey,
  sessionOptions,
  canStudy,
  accessMessage,
} from '@/entities/session';
import {
  isPlatformPath,
  safeReturnTo,
  SignOutButton,
} from '@/features/authentication';
import { ErrorState, LoadingState, Button } from '@/shared/ui';

function RequireSession() {
  const client = useQueryClient();
  const session = useQuery(sessionOptions());
  const href = useRouterState({ select: (state) => state.location.href });
  useEffect(() => {
    if (
      session.data === undefined ||
      (session.data !== null && canStudy(session.data))
    )
      return;
    const filters = {
      predicate: (query: { queryKey: readonly unknown[] }) =>
        query.queryKey[0] !== sessionKey[0],
    };
    void client.cancelQueries(filters).then(() => {
      client.removeQueries(filters);
    });
  }, [client, session.data]);
  if (session.isPending) return <LoadingState text="Проверяем вход…" />;
  if (session.isError)
    return (
      <ErrorState
        error={session.error}
        onRetry={() => void session.refetch()}
      />
    );
  if (session.data === null)
    return (
      <Navigate to="/login" search={{ redirect: safeReturnTo(href) }} replace />
    );
  if (!canStudy(session.data))
    return (
      <main className="main-content">
        <ErrorState
          title="Доступ к занятиям закрыт"
          error={accessMessage(session.data)}
          recovery={
            <>
              <Button variant="outline" onClick={() => void session.refetch()}>
                Проверить доступ
              </Button>
              <SignOutButton />
            </>
          }
        />
      </main>
    );
  const url = new URL(href, window.location.origin);
  const focused =
    url.pathname.startsWith('/lessons/') ||
    (url.pathname === '/practice' &&
      z.uuid().safeParse(url.searchParams.get('attempt')).success);
  return focused ? (
    <div className="platform-home-scope">
      <Outlet />
    </div>
  ) : (
    <PlatformLayout />
  );
}

export function SessionLayout() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  return isPlatformPath(pathname) ? <RequireSession /> : <Outlet />;
}
