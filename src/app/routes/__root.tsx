import { createRootRoute, Link } from '@tanstack/react-router';
import { SessionLayout } from '../layout/session-layout';
import { ErrorState } from '@/shared/ui';
export const Route = createRootRoute({
  component: SessionLayout,
  notFoundComponent: () => (
    <ErrorState
      error="Страница не найдена. Проверьте адрес."
      recovery={
        <Link to="/probniki" className="text-link">
          К пробным экзаменам
        </Link>
      }
    />
  ),
  errorComponent: ({ reset }) => (
    <ErrorState
      error="Ошибка страницы. Сохранённые ответы остаются на устройстве."
      onRetry={reset}
    />
  ),
});
