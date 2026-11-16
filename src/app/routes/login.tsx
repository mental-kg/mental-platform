import {
  createFileRoute,
  Outlet,
  useRouterState,
} from '@tanstack/react-router';
import { LoginPage, loginSearch } from '@/pages/login';
import { safeReturnTo } from '@/features/authentication';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/login')({
  head: () => pageHead('Вход', { noindex: true }),
  validateSearch: loginSearch,
  component: LoginRoute,
});

function LoginRoute() {
  const { redirect, method, contact } = Route.useSearch();
  const { pathname, state } = useRouterState({
    select: (router) => router.location,
  });
  if (pathname.replace(/\/+$/, '') !== '/login') return <Outlet />;
  return (
    <LoginPage
      returnTo={safeReturnTo(redirect)}
      initialMethod={method}
      initialContact={contact}
      resetDone={state.accountNotice === 'password-changed'}
      accountClosed={state.accountNotice === 'deletion-requested'}
    />
  );
}
