import { createFileRoute } from '@tanstack/react-router';
import { LoginPage } from '@/pages/login';
import { safeReturnTo } from '@/features/authentication';

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    search.redirect === undefined
      ? {}
      : { redirect: safeReturnTo(search.redirect) },
  component: LoginRoute,
});

function LoginRoute() {
  const { redirect } = Route.useSearch();
  return <LoginPage returnTo={redirect ?? '/'} />;
}
