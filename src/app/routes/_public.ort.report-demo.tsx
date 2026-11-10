import { lazy, Suspense } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { LoadingState } from '@/shared/ui';

const Demo = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/main-ort').then((module) => ({
        default: module.OrtReportDemoPage,
      })),
    )
  : () => null;

export const Route = createFileRoute('/_public/ort/report-demo')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) notFound({ throw: true });
  },
  component: () => (
    <Suspense fallback={<LoadingState text="Загружаем демо…" />}>
      <Demo />
    </Suspense>
  ),
});
