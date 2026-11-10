import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { authHandlers } from './auth-handlers';
import { diagnosticHandlers } from './diagnostic-handlers';
import { platformHandlers } from './platform-handlers';
import { env } from '@/shared/config';
export async function startMocks() {
  if (
    !document.cookie
      .split('; ')
      .some((item) => item.startsWith('mental_demo_session='))
  )
    document.cookie = `mental_demo_session=${crypto.randomUUID()}; SameSite=Lax; Path=/`;
  const worker = setupWorker(
    ...(env.mocks ? handlers : []),
    ...(env.authMocks ? [...authHandlers, ...platformHandlers] : []),
    ...(env.diagnosticMocks ? diagnosticHandlers : []),
  );
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
}
