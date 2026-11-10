import { lazy, Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { ErrorBoundary } from '@/shared/ui';
import { router } from '../router';
import { createQueryClient } from './query-client';
const client = createQueryClient();
const DebugTools = import.meta.env.DEV
  ? lazy(() => import('./debug-tools'))
  : () => null;
export function Application() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
        {import.meta.env.DEV && (
          <Suspense fallback={null}>
            <DebugTools />
          </Suspense>
        )}
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
