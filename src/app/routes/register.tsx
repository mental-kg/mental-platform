import { createFileRoute } from '@tanstack/react-router';
import { safeReturnTo } from '@/features/authentication';
import {
  registrationSubjects,
  type RegistrationSubject,
} from '@/features/registration';
import { RegisterPage } from '@/pages/register';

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
  return (
    <RegisterPage
      returnTo={redirect}
      initialSubjects={parseSubjects(subjects)}
    />
  );
}
