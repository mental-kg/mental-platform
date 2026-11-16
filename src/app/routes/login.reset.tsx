import { createFileRoute } from '@tanstack/react-router';
import { loginSearch, ResetPasswordPage } from '@/pages/login';

export const Route = createFileRoute('/login/reset')({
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
