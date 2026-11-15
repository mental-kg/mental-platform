import { lazy, Suspense } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { LoadingState } from '@/shared/ui';

const Playground = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/miki-playground').then((module) => ({
        default: module.MikiPlayground,
      })),
    )
  : () => null;

export const Route = createFileRoute('/dev/miki')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) notFound({ throw: true });
  },
  component: () => (
    <main id="main">
      <Suspense fallback={<LoadingState />}>
        <Playground />
      </Suspense>
    </main>
  ),
});
