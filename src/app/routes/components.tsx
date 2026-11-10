import { lazy, Suspense } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { LoadingState } from '@/shared/ui';

const Library = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/component-library').then((module) => ({
        default: module.ComponentLibraryPage,
      })),
    )
  : () => null;

export const Route = createFileRoute('/components')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) notFound({ throw: true });
  },
  component: () => (
    <main id="main" className="main-content">
      <Suspense fallback={<LoadingState text="Загружаем компоненты…" />}>
        <Library />
      </Suspense>
    </main>
  ),
});
