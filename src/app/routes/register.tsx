import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { sessionOptions, canStudy } from '@/entities/session';
import { ErrorState, LoadingState } from '@/shared/ui';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { safeReturnTo } from '@/features/authentication';
import {
  registrationSubjects,
  type RegistrationSubject,
} from '@/features/registration';
import { RegisterPage } from '@/pages/register';
import { pageHead } from '../lib/page-head';

function parseSubjects(value: unknown): RegistrationSubject[] {
  if (typeof value !== 'string') return [];
  const items = value.split(',');
  return items.length <= 10 &&
    new Set(items).size === items.length &&
    items.every((item): item is RegistrationSubject =>
      registrationSubjects.some((subject) => subject === item),
    )
    ? items
    : [];
}

export const Route = createFileRoute('/register')({
  head: () => pageHead('Регистрация', { noindex: true }),
  validateSearch: (
    search: Record<string, unknown>,
  ): { redirect: string; subjects?: string } => {
    const subjects = parseSubjects(search.subjects).join(',');
    return {
      redirect: safeReturnTo(search.redirect),
      ...(subjects ? { subjects } : {}),
    };
  },
  component: RegisterRoute,
});

// The return address may carry its own query, so it is passed as a full href.
function EnterPlatform({ href }: { href: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ href, replace: true });
  }, [navigate, href]);
  return <LoadingState text="Открываем платформу…" />;
}

function RegisterRoute() {
  const { redirect, subjects } = Route.useSearch();
  const session = useQuery(sessionOptions());
  // Новый ученик без явного адреса возврата начинает с учебного пути.
  const destination = redirect === '/' ? '/path' : redirect;
  if (session.isPending) return <LoadingState text="Открываем регистрацию…" />;
  // A failed background refresh must not discard a half-filled form.
  if (session.data === undefined)
    return (
      <ErrorState
        error={session.error}
        onRetry={() => void session.refetch()}
      />
    );
  if (session.data && canStudy(session.data))
    return <EnterPlatform href={destination} />;
  // A previously created child account can finish parent consent without registering again.
  if (session.data && session.data.account_status !== 'pending_parent_consent')
    return (
      <ErrorState error="Доступ к аккаунту закрыт. Войдите в другой аккаунт." />
    );
  return (
    <RegisterPage
      returnTo={destination}
      initialSubjects={parseSubjects(subjects)}
      pendingParent={session.data !== null}
    />
  );
}
