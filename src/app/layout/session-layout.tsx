import { z } from 'zod';
import { PlatformLayout } from './platform-layout';
import { AccountAudio } from './account-audio';
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HeadContent,
  Navigate,
  Outlet,
  useRouterState,
} from '@tanstack/react-router';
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
import {
  ErrorState,
  LoadingState,
  Button,
  ErrorRecoveryContext,
  ToastProvider,
} from '@/shared/ui';
import {
  isSubscriptionRequired,
  subscriptionOptions,
} from '@/entities/subscription';
import { SubscriptionWall } from '@/features/subscription-access';
import { ApiError } from '@/shared/api';

function ExpiredSession() {
  const client = useQueryClient();
  useEffect(() => {
    void client.cancelQueries({ queryKey: sessionKey }).then(() => {
      client.setQueryData(sessionKey, null);
    });
  }, [client]);
  return <LoadingState text="Открываем вход…" />;
}

function RequireSession() {
  const client = useQueryClient();
  const session = useQuery(sessionOptions());
  const subscription = useQuery({
    ...subscriptionOptions(),
    enabled: Boolean(session.data && canStudy(session.data)),
  });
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
    url.pathname.startsWith('/learn/') ||
    url.pathname.startsWith('/path/units/') ||
    (url.pathname === '/practice' &&
      z.uuid().safeParse(url.searchParams.get('attempt')).success);
  const learning =
    ['/homework', '/assignments', '/practice', '/saved', '/mistakes'].includes(
      url.pathname,
    ) || /^\/(?:lessons|learn|path|library)(?:\/|$)/.test(url.pathname);
  const locked =
    learning && subscription.data?.enforced && !subscription.data.isActive;
  const content = locked ? (
    <SubscriptionWall subscription={subscription.data} />
  ) : (
    <Outlet />
  );
  return (
    <ErrorRecoveryContext.Provider
      value={(error) => {
        if (isSubscriptionRequired(error))
          return <SubscriptionWall subscription={subscription.data} />;
        if (learning && error instanceof ApiError && error.status === 401)
          return <ExpiredSession />;
        if (
          learning &&
          error instanceof ApiError &&
          error.code === 'study_access_denied'
        )
          return (
            <ErrorState
              title="Доступ к занятиям закрыт"
              error="Проверьте доступ к аккаунту."
              onRetry={() => void session.refetch()}
            />
          );
        return null;
      }}
    >
      <AccountAudio>
        {focused ? (
          <div className="platform-home-scope">{content}</div>
        ) : (
          <PlatformLayout>{content}</PlatformLayout>
        )}
      </AccountAudio>
    </ErrorRecoveryContext.Provider>
  );
}

export function SessionLayout() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  return (
    <ToastProvider>
      <HeadContent />
      {isPlatformPath(pathname) ? <RequireSession /> : <Outlet />}
    </ToastProvider>
  );
}
