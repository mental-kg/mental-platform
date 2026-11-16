import { createFileRoute } from '@tanstack/react-router';
import { loginSearch, ResetPasswordPage } from '@/pages/login';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/login/reset')({
  head: () => pageHead('Восстановление доступа', { noindex: true }),
  validateSearch: loginSearch,
  component: ResetRoute,
});

function ResetRoute() {
  const { redirect, method, contact } = Route.useSearch();
  return (
    <ResetPasswordPage
      returnTo={redirect}
      initialMethod={method}
      initialContact={contact}
    />
  );
}
