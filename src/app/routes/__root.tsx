import { useEffect } from 'react';
import { reportClientError } from '@/shared/lib/client-errors';
import { createRootRoute, Link } from '@tanstack/react-router';
import { SessionLayout } from '../layout/session-layout';
import { ErrorState } from '@/shared/ui';
import { pageHead } from '../lib/page-head';
export const Route = createRootRoute({
  head: () => pageHead('Страница не найдена'),
  component: SessionLayout,
  notFoundComponent: () => (
    <ErrorState
      error="Страница не найдена. Проверьте адрес."
      recovery={
        <Link to="/ort" className="text-link">
          К пробным экзаменам
        </Link>
      }
    />
  ),
  errorComponent: RouteError,
});
function RouteError({ error, reset }: { error: unknown; reset: () => void }) {
  useEffect(() => {
    reportClientError(error);
  }, [error]);
  return (
    <ErrorState
      error="Ошибка страницы. Сохранённые ответы остаются на устройстве."
      onRetry={reset}
    />
  );
}
