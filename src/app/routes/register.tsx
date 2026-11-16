import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { sessionOptions, canStudy } from '@/entities/session';
import { env } from '@/shared/config';
import { ErrorState, LoadingState } from '@/shared/ui';
import { createFileRoute, Navigate } from '@tanstack/react-router';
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

function RegisterRoute() {
  const { redirect, subjects } = Route.useSearch();
  const session = useQuery(sessionOptions());
  const url = new URL(env.consultationUrl);
  const selected = parseSubjects(subjects).flatMap((subject) => {
    if (subject === 'history_kg') return ['history'];
    if (
      ['math', 'physics', 'chemistry', 'biology', 'english'].includes(subject)
    )
      return [subject];
    return [];
  });
  if (selected.length) url.searchParams.set('subjects', selected.join(','));
  const destination = url.toString();
  useEffect(() => {
    if (session.data === null) window.location.replace(destination);
  }, [session.data, destination]);
  if (session.isPending || session.data === null)
    return <LoadingState text="Открываем консультацию…" />;
  if (session.isError)
    return (
      <ErrorState
        error={session.error}
        onRetry={() => void session.refetch()}
      />
    );
  if (canStudy(session.data)) return <Navigate to="/homework" replace />;
  // A previously created child account can finish parent consent without repeating the questionnaire.
  if (session.data.account_status !== 'pending_parent_consent')
    return (
      <ErrorState error="Доступ к аккаунту закрыт. Войдите в другой аккаунт." />
    );
  return (
    <RegisterPage
      returnTo={redirect}
      initialSubjects={parseSubjects(subjects)}
    />
  );
}
